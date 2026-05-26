export type FailureCode =
  // Equip / inventory
  | 'class_restricted'
  | 'level_too_low'
  | 'slot_mismatch'
  | 'armor_type_restricted'
  | 'weapon_type_restricted'
  | 'item_not_found'
  | 'inventory_full'
  | 'bag_not_empty'
  | 'overflow_no_room'
  | 'not_a_bag'
  // Spell memorization
  | 'in_combat'
  | 'invalid_slot'
  | 'spell_unknown'
  // Stat allocation
  | 'no_points_available'
  | 'stat_hard_cap'
  | 'invalid_allocation'
  // Initialization
  | 'class_not_found'
  | 'invalid_name'
  // Travel / generic
  | 'invalid_target'
  // World / corpse
  | 'not_a_corpse'
  // Persistence (Unit 6)
  | 'invalid_slot_index'
  | 'slot_empty'
  | 'save_primary_failed'
  | 'save_quota_unrecoverable'
  | 'save_build_failed'
  | 'load_json_parse_failed'
  | 'load_schema_invalid'
  | 'load_checksum_mismatch'
  | 'load_both_keys_failed'
  | 'import_not_json'
  | 'import_schema_invalid'
  | 'import_file_too_large'
  | 'import_read_failed'
  // Prestige (Unit 7)
  | 'already_owned'
  | 'prerequisite_unmet'
  | 'insufficient_shards'
  | 'threshold_not_reached';

export type Result<T = void> =
  | { ok: true; value: T }
  | { ok: false; reason: FailureCode };

export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function okVoid(): Result<void> {
  return { ok: true, value: undefined };
}

export function fail(reason: FailureCode): Result<never> {
  return { ok: false, reason } as Result<never>;
}
