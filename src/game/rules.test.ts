import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from './maps';
import { generateProceduralMap } from './procedural';
import {
  BASE_MAX_TOWER_LEVEL,
  TOWER_ORDER,
  UNLOCK_WAVE_THRESHOLD,
  buildFlowField,
  calculateDamageAfterArmor,
  computeProgressionAfterWaveClear,
  computeTowerStats,
  createDefaultProfile,
  createDefaultSkillTree,
  generateWavePlan,
  getEnemyScaledHp,
  getPendingSpecializationTier,
  getTowerMaxInGameLevel,
  getTowerSellRefund,
  getTowerUpgradeCost,
  isTowerUnlocked,
  parseProfileJson,
  purchaseGlobalSkill,
  purchaseTowerSkill,
  sampleFlowField,
} from './rules';

test('all 5 medieval maps have connected flow fields from every spawn breach to the citadel gate', () => {
  assert.equal(MAPS.length, 5);
  for (const map of MAPS) {
    const field = buildFlowField(map);
    for (const spawn of map.spawns) {
      const cx = spawn.x + spawn.w * 0.5;
      const cy = spawn.y + spawn.h * 0.5;
      const sample = sampleFlowField(field, cx, cy);
      assert.ok(sample.dist < 1e6, `Map ${map.id} must connect spawn to goal`);
      assert.ok(Math.hypot(sample.vx, sample.vy) > 0.5);
    }
  }
});

test('only the first tower is unlocked initially and each unlocked fortress unlocks the next tower', () => {
  assert.equal(isTowerUnlocked('ballista', 0), true);
  assert.equal(isTowerUnlocked('catapult', 0), false);
  assert.equal(isTowerUnlocked('tar', 0), false);
  assert.equal(isTowerUnlocked('cannon', 0), false);
  assert.equal(isTowerUnlocked('brazier', 0), false);

  assert.equal(isTowerUnlocked('catapult', 1), true);
  assert.equal(isTowerUnlocked('tar', 1), false);

  for (const type of TOWER_ORDER) {
    assert.equal(isTowerUnlocked(type, 4), true);
  }
});

test('restored level 1 ballista deals punchy damage against wave 1 orcs', () => {
  const tree = createDefaultSkillTree();
  const stats = computeTowerStats('ballista', 1, null, null, tree);
  const gruntHp = getEnemyScaledHp('orc_grunt', 1, 0);
  const dmgPerShot = calculateDamageAfterArmor(stats.damage, 0, stats.armorPiercing);
  const shotsToKill = Math.ceil(gruntHp / dmgPerShot);
  assert.equal(stats.damage, 20);
  assert.equal(gruntHp, 56);
  assert.equal(shotsToKill, 3);
});

test('procedural map generator produces varied, deterministic, and connected caverns across all 5 fortresses', () => {
  for (const template of MAPS) {
    const mapA = generateProceduralMap(template.id, 12345);
    const mapA2 = generateProceduralMap(template.id, 12345);
    const mapB = generateProceduralMap(template.id, 98765);

    // Deterministic for same seed
    assert.deepEqual(mapA.obstacles, mapA2.obstacles);
    assert.deepEqual(mapA.buildPads, mapA2.buildPads);

    // Varied across different seeds
    const differentGeometry =
      JSON.stringify(mapA.obstacles) !== JSON.stringify(mapB.obstacles) ||
      mapA.goal.x !== mapB.goal.x;
    assert.ok(differentGeometry, `Expected seeds 12345 and 98765 to differ on ${template.id}`);

    // Both maps must have >=10 build pads and connected flow fields from every spawn to the gate
    for (const procMap of [mapA, mapB]) {
      assert.ok(procMap.buildPads.length >= 10, `Expected >=10 pads on ${procMap.id}`);
      const field = buildFlowField(procMap);
      for (const sp of procMap.spawns) {
        const cx = sp.x + sp.w * 0.5;
        const cy = sp.y + sp.h * 0.5;
        const sample = sampleFlowField(field, cx, cy);
        assert.ok(sample.dist < 1e6, `Procedural ${procMap.id} seed ${procMap.seed} must connect spawn to goal`);
      }
    }
  }
});

test('skill tree purchases unlock extra tower levels up to 10 and block locked towers', () => {
  let profile = createDefaultProfile();
  profile.masteryPoints = 50;

  // Cannot buy catapult skill while only level 1 (index 0) is unlocked
  assert.equal(purchaseTowerSkill(profile, 'catapult', 'levelCap'), null);

  // Can buy ballista levelCap ranks raising max in-game level from 5 -> 10
  assert.equal(getTowerMaxInGameLevel('ballista', profile.skillTree), BASE_MAX_TOWER_LEVEL);
  for (let i = 0; i < 5; i++) {
    const next = purchaseTowerSkill(profile, 'ballista', 'levelCap');
    assert.ok(next !== null, `Purchase rank ${i + 1} should succeed`);
    profile = next;
  }
  assert.equal(getTowerMaxInGameLevel('ballista', profile.skillTree), 10);
  // Cannot buy beyond rank 5
  assert.equal(purchaseTowerSkill(profile, 'ballista', 'levelCap'), null);

  // Global fortress skill works too
  const withGold = purchaseGlobalSkill(profile, 'startingGoldRank');
  assert.ok(withGold !== null);
  assert.equal(withGold.skillTree.startingGoldRank, 1);
});

test('in-game specializations trigger at levels 5 and 10 with distinct mechanical branches', () => {
  assert.equal(getPendingSpecializationTier(3, 10), null);
  assert.equal(getPendingSpecializationTier(4, 5), 5);
  assert.equal(getPendingSpecializationTier(5, 5), null);
  assert.equal(getPendingSpecializationTier(9, 10), 10);
  assert.equal(getPendingSpecializationTier(10, 10), null);

  const tree = createDefaultSkillTree();
  const branchA5 = computeTowerStats('ballista', 5, 'A', null, tree);
  const branchB5 = computeTowerStats('ballista', 5, 'B', null, tree);
  assert.equal(branchA5.multiShot, 2);
  assert.equal(branchB5.multiShot, 1);
  assert.equal(branchB5.armorPiercing, true);
  assert.ok(branchB5.damage > branchA5.damage);

  const branchA10 = computeTowerStats('ballista', 10, 'A', 'A', tree);
  const branchB10 = computeTowerStats('ballista', 10, 'B', 'B', tree);
  assert.equal(branchA10.multiShot, 3);
  assert.ok(branchB10.bossDamageMultiplier > 1.5);
  assert.ok(branchB10.range > branchA10.range);
});

test('clearing wave 15 unlocks the next fortress and awards mastery points', () => {
  const initial = createDefaultProfile();
  const before = computeProgressionAfterWaveClear(initial, MAPS[0].id, 0, UNLOCK_WAVE_THRESHOLD - 1);
  assert.equal(before.newlyUnlockedMapIndex, null);
  assert.ok(before.masteryReward >= 2);

  const at15 = computeProgressionAfterWaveClear(
    before.updatedProfile,
    MAPS[0].id,
    0,
    UNLOCK_WAVE_THRESHOLD
  );
  assert.equal(at15.newlyUnlockedMapIndex, 1);
  assert.equal(at15.updatedProfile.unlockedLevelIndex, 1);
  assert.ok(at15.masteryReward >= 10);
  assert.ok(at15.updatedProfile.masteryPoints > before.updatedProfile.masteryPoints);
});

test('wave 1 starts with orcs, upgrade costs scale cleanly, and legacy saves migrate safely', () => {
  const w1 = generateWavePlan(1, 0);
  assert.equal(w1.groups[0].archetype, 'orc_grunt');

  const c1 = getTowerUpgradeCost('ballista', 1, 5);
  const c4 = getTowerUpgradeCost('ballista', 4, 5);
  const c5 = getTowerUpgradeCost('ballista', 5, 5);
  assert.ok(c1 !== null && c4 !== null && c4 > c1);
  assert.equal(c5, null);
  assert.equal(getTowerSellRefund(100), 70);

  // Legacy v1 save without skillTree/masteryPoints migrates without crashing
  const migrated = parseProfileJson(
    JSON.stringify({
      version: 1,
      unlockedLevelIndex: 1,
      bestWaveByMap: { 'desfiladero-piedra': 16 },
      totalKills: 250,
      muted: false,
      activeRun: null,
    })
  );
  assert.equal(migrated.unlockedLevelIndex, 1);
  assert.equal(migrated.masteryPoints, 0);
  assert.equal(migrated.skillTree.towers.ballista.levelCap, 0);
});
