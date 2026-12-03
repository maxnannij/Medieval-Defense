import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from './maps';
import {
  UNLOCK_WAVE_THRESHOLD,
  buildFlowField,
  calculateDamageAfterArmor,
  computeProgressionAfterWaveClear,
  createDefaultProfile,
  generateWavePlan,
  getEnemyScaledHp,
  getTowerSellRefund,
  getTowerUpgradeCost,
  parseProfileJson,
  sampleFlowField,
} from './rules';

test('every medieval map has a connected flow field from all spawn breaches to the citadel gate', () => {
  for (const map of MAPS) {
    const field = buildFlowField(map);
    for (const spawn of map.spawns) {
      const cx = spawn.x + spawn.w * 0.5;
      const cy = spawn.y + spawn.h * 0.5;
      const sample = sampleFlowField(field, cx, cy);
      assert.ok(
        sample.dist < 1e6,
        `Map ${map.id} spawn (${cx}, ${cy}) must have a finite path to goal, got ${sample.dist}`
      );
      assert.ok(
        Math.hypot(sample.vx, sample.vy) > 0.5,
        `Map ${map.id} spawn should have a valid steering direction`
      );
    }
  }
});

test('wave 1 spawns orc grunts and wave count & HP scale endlessly beyond wave 15', () => {
  const wave1 = generateWavePlan(1, 0);
  assert.equal(wave1.groups.length, 1);
  assert.equal(wave1.groups[0].archetype, 'orc_grunt');
  assert.ok(wave1.totalEnemies >= 20, 'Wave 1 should already feel like a massive orc pack');

  const wave10 = generateWavePlan(10, 0);
  assert.equal(wave10.isBossWave, true);
  assert.ok(wave10.groups.some((g) => g.archetype === 'orc_warlord'));

  const wave15 = generateWavePlan(15, 0);
  assert.equal(wave15.isBossWave, true);
  assert.ok(wave15.totalEnemies > wave1.totalEnemies * 3);

  const wave22 = generateWavePlan(22, 0);
  assert.ok(wave22.totalEnemies > wave15.totalEnemies);
  assert.ok(getEnemyScaledHp('orc_grunt', 22, 0) > getEnemyScaledHp('orc_grunt', 15, 0));
});

test('clearing wave 15 unlocks the next level exactly once and updates best wave', () => {
  const initial = createDefaultProfile();
  assert.equal(initial.unlockedLevelIndex, 0);

  const beforeThreshold = computeProgressionAfterWaveClear(initial, MAPS[0].id, 0, UNLOCK_WAVE_THRESHOLD - 1);
  assert.equal(beforeThreshold.newlyUnlockedMapIndex, null);
  assert.equal(beforeThreshold.updatedProfile.unlockedLevelIndex, 0);
  assert.equal(beforeThreshold.updatedProfile.bestWaveByMap[MAPS[0].id], 14);

  const atThreshold = computeProgressionAfterWaveClear(
    beforeThreshold.updatedProfile,
    MAPS[0].id,
    0,
    UNLOCK_WAVE_THRESHOLD
  );
  assert.equal(atThreshold.newlyUnlockedMapIndex, 1);
  assert.equal(atThreshold.updatedProfile.unlockedLevelIndex, 1);
  assert.equal(atThreshold.updatedProfile.bestWaveByMap[MAPS[0].id], 15);

  // Continuing endless past wave 15 on map 0 does not unlock map 2 prematurely
  const endlessWave = computeProgressionAfterWaveClear(
    atThreshold.updatedProfile,
    MAPS[0].id,
    0,
    20
  );
  assert.equal(endlessWave.newlyUnlockedMapIndex, null);
  assert.equal(endlessWave.updatedProfile.unlockedLevelIndex, 1);
  assert.equal(endlessWave.updatedProfile.bestWaveByMap[MAPS[0].id], 20);
});

test('tower economy and armor piercing damage math are exact', () => {
  assert.equal(getTowerUpgradeCost('ballista', 1), 65);
  assert.equal(getTowerUpgradeCost('ballista', 2), 115);
  assert.equal(getTowerUpgradeCost('ballista', 3), null);
  assert.equal(getTowerSellRefund(100), 70);

  const nonPiercing = calculateDamageAfterArmor(100, 0.4, false);
  const piercing = calculateDamageAfterArmor(100, 0.4, true);
  assert.equal(nonPiercing, 60);
  assert.ok(piercing > nonPiercing);
});

test('local save parser safely handles valid saves and malformed JSON', () => {
  const bad = parseProfileJson('{invalid json');
  assert.equal(bad.unlockedLevelIndex, 0);
  assert.equal(bad.activeRun, null);

  const valid = parseProfileJson(
    JSON.stringify({
      version: 1,
      unlockedLevelIndex: 2,
      bestWaveByMap: { 'desfiladero-piedra': 18 },
      totalKills: 420,
      muted: true,
      activeRun: {
        mapId: 'desfiladero-piedra',
        wave: 7,
        gold: 140,
        lives: 18,
        maxLives: 20,
        kills: 155,
        score: 2100,
        towers: [{ padId: 'p1', type: 'ballista', level: 2, priority: 'first', totalInvested: 115, kills: 42 }],
        timestamp: 1700000000000,
      },
    })
  );
  assert.equal(valid.unlockedLevelIndex, 2);
  assert.equal(valid.bestWaveByMap['desfiladero-piedra'], 18);
  assert.equal(valid.activeRun?.wave, 7);
  assert.equal(valid.activeRun?.towers.length, 1);
});
