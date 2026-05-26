import type { ItemDefinition, SpellDefinition } from '@/data/types';

// ─────────────────────────── Constants ───────────────────────────

export const HIT_CHANCE_FLOOR = 0.10;
export const HIT_CHANCE_CEILING = 0.95;
export const MOB_HIT_CHANCE_CEILING = 0.85;
export const XP_REWARD_MIN_MULTIPLIER = 0.5;
export const XP_REWARD_MAX_MULTIPLIER = 2.5;
export const XP_TO_AP_CONVERSION_RATE = 0.01;
export const UNARMED_DAMAGE = { min: 1, max: 2 };
export const UNARMED_DELAY_MS = 4000;
export const MOB_DEFAULT_DELAY_MS = 3000;
export const ATTACK_LOOP_TICK_MS = 250;

// ─────────────────────────── COMBAT-01 ───────────────────────────

export function calculatePlayerHitChance(attackerSkill: number, defenderAC: number): number {
  const raw = 0.85 + attackerSkill / 200 - defenderAC / (defenderAC + 100);
  return Math.max(HIT_CHANCE_FLOOR, Math.min(HIT_CHANCE_CEILING, raw));
}

// ─────────────────────────── COMBAT-02 ───────────────────────────

export function calculateMeleeDamage(
  weaponDef: ItemDefinition | null,
  attackerStr: number,
  weaponSkill: number,
  random: () => number = Math.random,
): number {
  const range = weaponDef?.damage ?? UNARMED_DAMAGE;
  const span = range.max - range.min + 1;
  const base = range.min + Math.floor(random() * span);
  const strBonus = Math.floor(attackerStr / 10);
  const skillBonus = Math.floor(weaponSkill / 20);
  return Math.max(1, base + strBonus + skillBonus);
}

// ─────────────────────────── COMBAT-03 ───────────────────────────

export function calculateSpellDamage(
  spell: SpellDefinition,
  primaryStatValue: number,
  characterLevel: number,
  random: () => number = Math.random,
): number {
  if (!spell.damageRange) return 0;
  const span = spell.damageRange.max - spell.damageRange.min + 1;
  const base = spell.damageRange.min + Math.floor(random() * span);
  const statBonus = Math.floor(primaryStatValue / 5);
  const levelBonus = Math.floor(characterLevel / 2);
  return Math.max(1, base + statBonus + levelBonus);
}

// ─────────────────────────── COMBAT-04 ───────────────────────────

export function calculateHeal(
  spell: SpellDefinition,
  primaryStatValue: number,
  random: () => number = Math.random,
): number {
  if (!spell.healRange) return 0;
  const span = spell.healRange.max - spell.healRange.min + 1;
  const base = spell.healRange.min + Math.floor(random() * span);
  const statBonus = Math.floor(primaryStatValue / 8);
  return Math.max(1, base + statBonus);
}

// ─────────────────────────── COMBAT-05 ───────────────────────────

export function calculateXPReward(
  mobLevel: number,
  playerLevel: number,
  baseXP: number,
): number {
  const diff = mobLevel - playerLevel;
  const rawMultiplier = 1 + diff * 0.05;
  const multiplier = Math.max(
    XP_REWARD_MIN_MULTIPLIER,
    Math.min(XP_REWARD_MAX_MULTIPLIER, rawMultiplier),
  );
  return Math.max(1, Math.floor(baseXP * multiplier));
}

// ─────────────────────────── COMBAT-06 ───────────────────────────

export function calculateMobHitChance(mobLevel: number, playerAC: number): number {
  const mobAttackRating = mobLevel * 10;
  const raw = mobAttackRating / (mobAttackRating + playerAC);
  return Math.max(HIT_CHANCE_FLOOR, Math.min(MOB_HIT_CHANCE_CEILING, raw));
}

// ─────────────────────────── COMBAT-10 ───────────────────────────

export function apFromXP(xpAmount: number): number {
  if (xpAmount <= 0) return 0;
  return Math.floor(xpAmount * XP_TO_AP_CONVERSION_RATE);
}
