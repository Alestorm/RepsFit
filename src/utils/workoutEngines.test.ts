import test from 'node:test';
import assert from 'node:assert/strict';
import { formatWeight, displayToCanonicalKg, estimate1RM } from './unitConverter';
import { buildWorkoutSessionFromTemplate } from './intensityEngine';
import { checkLumbarOverload } from './fatigueEngine';
import { getExerciseVideoUrl } from './videoHelper';
import { filterExercises, normalizeText, rankSubstituteExercises } from './searchHelper';
import { DEFAULT_EXERCISES, CATALOG_VERSION, APP_CONFIG } from '../data/defaultExercises';
import { DEFAULT_TEMPLATES } from '../data/defaultTemplates';
import { getWeekCalendarDays, toLocalDateKey } from './weekCalendar';
import { Exercise } from '../types';

test('catalog integrity: loads v1.2.3 unified catalog (105 exercises, 5 guided templates, appConfig)', () => {
  assert.equal(CATALOG_VERSION, '1.2.3');
  assert.equal(DEFAULT_EXERCISES.length, 105);
  assert.ok(DEFAULT_EXERCISES.every(ex => !ex.videoUrl), 'No default exercise should pin a fixed videoUrl');
  assert.equal(DEFAULT_TEMPLATES.length, 5);
  const adductorExercises = filterExercises(DEFAULT_EXERCISES, { muscle: 'Aductores' });
  assert.equal(adductorExercises.length, 4);

  assert.equal(APP_CONFIG.targetAudience, 'principiantes');
  assert.equal(APP_CONFIG.guidedMode, true);
  assert.equal(APP_CONFIG.trackTonnage, false);
  assert.equal(APP_CONFIG.trackEstimated1RM, false);
  assert.equal(APP_CONFIG.requireDetailedFormLogging, false);

  for (const tpl of DEFAULT_TEMPLATES) {
    assert.equal(tpl.modoGuiado, true, `Expected modoGuiado=true on ${tpl.id}`);
    assert.ok(tpl.notaPrincipiante && tpl.notaPrincipiante.length > 10, `Missing notaPrincipiante on ${tpl.id}`);
  }

  const catalog = new Map<string, Exercise>(DEFAULT_EXERCISES.map(ex => [ex.id, ex]));

  for (const ex of DEFAULT_EXERCISES) {
    assert.ok(ex.visuals?.cues && ex.visuals.cues.length === 3, `Missing 3 cues for ${ex.id}`);
    for (const eqId of ex.equivalentes) {
      assert.ok(catalog.has(eqId), `Broken equivalent ${eqId} on ${ex.id}`);
    }
    if (ex.equipo === 'Máquina guiada' || ex.equipo === 'Polea' || ex.equipo === 'Máquina Smith') {
      const hasFreeWeightOrBodyweight = ex.equivalentes.some(eqId => {
        const target = catalog.get(eqId);
        return (
          target &&
          (target.equipo === 'Mancuernas' ||
            target.equipo === 'Peso corporal' ||
            target.equipo === 'Barra libre')
        );
      });
      assert.ok(
        hasFreeWeightOrBodyweight,
        `Machine/Cable exercise ${ex.id} lacks free-weight/bodyweight equivalent`
      );
    }
  }
});

test('unitConverter: accurately converts between kg and lb and calculates 1RM', () => {
  assert.equal(formatWeight(100, 'kg'), '100 kg');
  assert.equal(formatWeight(100, 'lb'), '220.5 lb');

  const canonicalFromLb = displayToCanonicalKg(220.5, 'lb');
  assert.ok(Math.abs(canonicalFromLb - 100) < 0.1);

  const calculated1RM = estimate1RM(100, 5); // 100 * (36 / (37 - 5)) = 112.5
  assert.equal(calculated1RM, 112.5);
  assert.equal(estimate1RM(100, 1), 100);
});

test('intensityEngine: honors seriesObjetivo, opcionales, tren-superior-completo, and superserieSugerida', () => {
  const catalog = new Map<string, Exercise>(DEFAULT_EXERCISES.map(ex => [ex.id, ex]));

  const pushTemplate = DEFAULT_TEMPLATES.find(t => t.id === 'pecho-hombros-triceps')!;
  const upperTemplate = DEFAULT_TEMPLATES.find(t => t.id === 'tren-superior-completo')!;

  // RAPIDA MODE: caps to <= 4 exercises, excludes opcionales, shorter rests
  const rapidaSession = buildWorkoutSessionFromTemplate(pushTemplate, 'rapida', catalog, undefined, {
    selectedOptionalIds: ['press-hombro-mancuernas']
  });
  assert.equal(rapidaSession.modoIntensidad, 'rapida');
  assert.ok(rapidaSession.ejercicios.length <= 4);
  assert.ok(!rapidaSession.ejercicios.some(e => e.exerciseId === 'press-hombro-mancuernas'));
  assert.ok(rapidaSession.ejercicios[0].descansoSegundos <= 60);

  // NORMAL MODE on tren-superior-completo: keeps all 6 base exercises + pairs superserieSugerida + 1 CAL + 3 effective sets
  const normalUpper = buildWorkoutSessionFromTemplate(upperTemplate, 'normal', catalog);
  assert.equal(normalUpper.ejercicios.length, 6);
  const curlEx = normalUpper.ejercicios.find(e => e.exerciseId === 'curl-barra')!;
  const tricepsEx = normalUpper.ejercicios.find(e => e.exerciseId === 'extension-triceps-polea')!;
  assert.equal(curlEx.superserieConId, 'extension-triceps-polea');
  assert.equal(tricepsEx.superserieConId, 'curl-barra');
  assert.equal(normalUpper.ejercicios[0].series.filter(s => s.tipoSerie === 'calentamiento').length, 1);
  assert.equal(curlEx.series.filter(s => s.tipoSerie === 'calentamiento').length, 1);
  assert.equal(curlEx.series.filter(s => s.tipoSerie === 'efectiva').length, 3);

  // INTENSA MODE: uses seriesObjetivo.max (4 sets), adds intensity technique, activates opcionales
  const intensaSession = buildWorkoutSessionFromTemplate(pushTemplate, 'intensa', catalog, undefined, {
    selectedOptionalIds: ['press-hombro-mancuernas']
  });
  assert.equal(intensaSession.ejercicios.length, 6);
  const effectiveSets = intensaSession.ejercicios[0].series.filter(s => s.tipoSerie === 'efectiva');
  assert.equal(effectiveSets.length, 4);
  assert.ok(effectiveSets[effectiveSets.length - 1].tecnicaIntensidad !== undefined);
});

test('fatigueEngine: tren-inferior-gluteo-sentadilla triggers lumbar overload alert in Intensa (4+4=8 sets)', () => {
  const catalog = new Map<string, Exercise>(DEFAULT_EXERCISES.map(ex => [ex.id, ex]));
  const legGluteTemplate = DEFAULT_TEMPLATES.find(t => t.id === 'tren-inferior-gluteo-sentadilla')!;

  const intensaLegSession = buildWorkoutSessionFromTemplate(legGluteTemplate, 'intensa', catalog);
  const alert = checkLumbarOverload(
    intensaLegSession.ejercicios.map(e => ({
      exerciseId: e.exerciseId,
      effectiveSets: e.series.filter(s => s.tipoSerie === 'efectiva').length
    })),
    catalog
  );

  assert.ok(alert !== null);
  assert.equal(alert?.level, 'critica');
  assert.ok(alert?.detalles?.includes('Hip Thrust con barra libre'));
  assert.ok(alert?.detalles?.includes('Sentadilla trasera con barra libre'));
});

test('videoHelper: builds dynamic query with videoSearchPrefs or returns pinned videoUrl', () => {
  const exerciseWithoutUrl = DEFAULT_EXERCISES[0];
  const url1 = getExerciseVideoUrl(exerciseWithoutUrl, {
    preferShorts: true,
    preferredChannel: 'Powerexplosive'
  });
  assert.ok(url1.includes('youtube.com/results?search_query='));
  assert.ok(url1.includes('shorts'));
  assert.ok(url1.includes('Powerexplosive'));

  const exerciseWithCustomUrl = {
    ...DEFAULT_EXERCISES[0],
    videoUrl: 'https://youtu.be/demo123?t=15'
  };
  const url2 = getExerciseVideoUrl(exerciseWithCustomUrl, { preferShorts: true });
  assert.equal(url2, 'https://youtu.be/demo123?t=15');

  const aduccionMaquina = DEFAULT_EXERCISES.find(ex => ex.id === 'aduccion-cadera-maquina')!;
  const aduccionMaquinaUrl = getExerciseVideoUrl(aduccionMaquina);
  assert.ok(aduccionMaquinaUrl.includes('youtube.com/results?search_query='));
  const decodedAduccionMaquina = decodeURIComponent(aduccionMaquinaUrl);
  assert.ok(decodedAduccionMaquina.includes('aductores') && decodedAduccionMaquina.includes('cerrar piernas'));

  const aduccionPolea = DEFAULT_EXERCISES.find(ex => ex.id === 'aduccion-cadera-polea')!;
  const aduccionSearch = decodeURIComponent(getExerciseVideoUrl(aduccionPolea));
  assert.ok(aduccionSearch.includes('aductores') && aduccionSearch.includes('cerrar piernas'));

  const abduccionMaquina = DEFAULT_EXERCISES.find(ex => ex.id === 'abduccion-cadera-maquina')!;
  const abduccionSearch = decodeURIComponent(getExerciseVideoUrl(abduccionMaquina));
  assert.ok(abduccionSearch.includes('gluteo medio') && abduccionSearch.includes('abrir piernas'));
});

test('searchHelper & live substitution: curated small-gym order + lumbar/grip priority ranking', () => {
  assert.equal(normalizeText('Jalón al Pecho'), 'jalon al pecho');

  const jalonResults = filterExercises(DEFAULT_EXERCISES, { searchTerm: 'jalon' });
  assert.ok(jalonResults.some(ex => ex.id === 'jalon-pecho-polea'));

  const pressBanca = filterExercises(DEFAULT_EXERCISES, { searchTerm: 'press barra' });
  assert.ok(pressBanca.some(ex => ex.id === 'press-plano-barra'));

  const bicepsResults = filterExercises(DEFAULT_EXERCISES, { searchTerm: 'biceps' });
  assert.ok(bicepsResults.length >= 6);

  // Curated small-gym order on machine chest press: Mancuernas first, Barra libre second
  const machineChest = DEFAULT_EXERCISES.find(ex => ex.id === 'press-plano-maquina')!;
  const rankedChest = rankSubstituteExercises(machineChest, DEFAULT_EXERCISES);
  assert.equal(rankedChest[0].id, 'press-plano-mancuernas');
  assert.equal(rankedChest[1].id, 'press-plano-barra');

  // Curated small-gym order on isolation exercise (Peck Deck): Mancuernas first, and all default candidates belong to Pecho
  const peckDeck = DEFAULT_EXERCISES.find(ex => ex.id === 'peck-deck')!;
  const rankedPeckDeck = rankSubstituteExercises(peckDeck, DEFAULT_EXERCISES);
  assert.equal(rankedPeckDeck[0].id, 'aperturas-mancuernas');
  assert.ok(rankedPeckDeck.every(ex => ex.grupoPrincipal === 'Pecho'));

  // Rank substitutes for Sentadilla trasera con barra libre when protecting lumbar
  const squat = DEFAULT_EXERCISES.find(ex => ex.id === 'sentadilla-trasera-barra')!;
  const rankedLowLumbar = rankSubstituteExercises(squat, DEFAULT_EXERCISES, {
    protectLumbar: true
  });
  assert.equal(rankedLowLumbar[0].demandaLumbar, 'Baja');
  assert.ok(
    rankedLowLumbar[0].id === 'sentadilla-hack' || rankedLowLumbar[0].id === 'prensa-45',
    `Expected sentadilla-hack or prensa-45 first, got ${rankedLowLumbar[0].id}`
  );

  // Disambiguate Aducción (inner thigh, closing legs) vs Abducción (glute medius, opening legs)
  const cerrarPiernas = filterExercises(DEFAULT_EXERCISES, { searchTerm: 'cerrar piernas' });
  assert.equal(cerrarPiernas.length, 4);
  assert.ok(cerrarPiernas.every(ex => ex.grupoPrincipal === 'Aductores'));

  const abrirPiernas = filterExercises(DEFAULT_EXERCISES, { searchTerm: 'abrir pierna' });
  assert.equal(abrirPiernas.length, 3);
  assert.ok(abrirPiernas.every(ex => ex.grupoPrincipal === 'Glúteos' && ex.id.startsWith('abduccion-')));

  const aduccionMaquina = DEFAULT_EXERCISES.find(ex => ex.id === 'aduccion-cadera-maquina')!;
  const aduccionSubs = rankSubstituteExercises(aduccionMaquina, DEFAULT_EXERCISES);
  assert.ok(aduccionSubs.every(ex => ex.grupoPrincipal === 'Aductores'));

  const abduccionMaquina = DEFAULT_EXERCISES.find(ex => ex.id === 'abduccion-cadera-maquina')!;
  const abduccionSubs = rankSubstituteExercises(abduccionMaquina, DEFAULT_EXERCISES);
  assert.ok(!abduccionSubs.some(ex => ex.grupoPrincipal === 'Aductores'));
  assert.equal(abduccionSubs[0].id, 'abduccion-cadera-polea');
  assert.equal(abduccionSubs[1].id, 'abduccion-cadera-corporal');
});

test('weekCalendar: builds Mon-Sun 7-day grid and maps completed routines accurately', () => {
  const wednesday = new Date(2026, 11, 16, 15, 0, 0); // Wed Dec 16 2026
  const monday = new Date(2026, 11, 14, 18, 30, 0);
  const mockSessions = [
    {
      id: 's1',
      templateId: 'espalda-biceps',
      nombre: 'Espalda y bíceps (tirón) (NORMAL)',
      modoIntensidad: 'normal' as const,
      fechaInicio: monday.getTime(),
      fechaFin: monday.getTime() + 2400_000,
      estado: 'completada' as const,
      ejercicios: []
    },
    {
      id: 's-in-progress',
      templateId: 'pecho-hombros-triceps',
      nombre: 'No completada',
      modoIntensidad: 'rapida' as const,
      fechaInicio: wednesday.getTime(),
      estado: 'en_progreso' as const,
      ejercicios: []
    }
  ];

  const days = getWeekCalendarDays(mockSessions, wednesday, 0);
  assert.equal(days.length, 7);
  assert.equal(days[0].weekdayShort, 'Lun');
  assert.equal(days[0].dateKey, toLocalDateKey(monday));
  assert.equal(days[0].sessions.length, 1);
  assert.equal(days[2].weekdayShort, 'Mié');
  assert.equal(days[2].isToday, true);
  assert.equal(days[2].sessions.length, 0); // ignores en_progreso

  const prevWeek = getWeekCalendarDays(mockSessions, wednesday, -1);
  assert.equal(prevWeek[0].dayNum, 7); // Mon Dec 7
});
