-- Seed the District > Thana > Zone > Sub-Zone > TJ/Box location hierarchy
-- used for company clients. Idempotent: each row is only inserted if a row
-- with the same name/level/parent doesn't already exist, so re-running this
-- (e.g. on a fresh import) never creates duplicates.

-- District: Dhaka
INSERT INTO locations (name, level, parent_id)
SELECT 'Dhaka', 'district', NULL
WHERE NOT EXISTS (
  SELECT 1 FROM locations WHERE name = 'Dhaka' AND level = 'district' AND parent_id IS NULL
);

-- Thana: Lalbag (under Dhaka)
INSERT INTO locations (name, level, parent_id)
SELECT 'Lalbag', 'thana', d.id
FROM locations d
WHERE d.name = 'Dhaka' AND d.level = 'district'
AND NOT EXISTS (
  SELECT 1 FROM locations WHERE name = 'Lalbag' AND level = 'thana' AND parent_id = d.id
);

-- Thana: Chak Bazar (under Dhaka)
INSERT INTO locations (name, level, parent_id)
SELECT 'Chak Bazar', 'thana', d.id
FROM locations d
WHERE d.name = 'Dhaka' AND d.level = 'district'
AND NOT EXISTS (
  SELECT 1 FROM locations WHERE name = 'Chak Bazar' AND level = 'thana' AND parent_id = d.id
);

-- Zone: Lalbag (under Thana Lalbag)
INSERT INTO locations (name, level, parent_id)
SELECT 'Lalbag', 'zone', t.id
FROM locations t
WHERE t.name = 'Lalbag' AND t.level = 'thana'
AND NOT EXISTS (
  SELECT 1 FROM locations WHERE name = 'Lalbag' AND level = 'zone' AND parent_id = t.id
);

-- Zone: Chak Bazar (under Thana Chak Bazar)
INSERT INTO locations (name, level, parent_id)
SELECT 'Chak Bazar', 'zone', t.id
FROM locations t
WHERE t.name = 'Chak Bazar' AND t.level = 'thana'
AND NOT EXISTS (
  SELECT 1 FROM locations WHERE name = 'Chak Bazar' AND level = 'zone' AND parent_id = t.id
);

-- Zone: Chadnighat (under Thana Chak Bazar)
INSERT INTO locations (name, level, parent_id)
SELECT 'Chadnighat', 'zone', t.id
FROM locations t
WHERE t.name = 'Chak Bazar' AND t.level = 'thana'
AND NOT EXISTS (
  SELECT 1 FROM locations WHERE name = 'Chadnighat' AND level = 'zone' AND parent_id = t.id
);

-- Zone: Khajedewan (under Thana Chak Bazar)
INSERT INTO locations (name, level, parent_id)
SELECT 'Khajedewan', 'zone', t.id
FROM locations t
WHERE t.name = 'Chak Bazar' AND t.level = 'thana'
AND NOT EXISTS (
  SELECT 1 FROM locations WHERE name = 'Khajedewan' AND level = 'zone' AND parent_id = t.id
);

-- Zone: Horonath Ghosh Road (under Thana Chak Bazar)
INSERT INTO locations (name, level, parent_id)
SELECT 'Horonath Ghosh Road', 'zone', t.id
FROM locations t
WHERE t.name = 'Chak Bazar' AND t.level = 'thana'
AND NOT EXISTS (
  SELECT 1 FROM locations WHERE name = 'Horonath Ghosh Road' AND level = 'zone' AND parent_id = t.id
);

-- Zone: Urdu Road (under Thana Chak Bazar)
INSERT INTO locations (name, level, parent_id)
SELECT 'Urdu Road', 'zone', t.id
FROM locations t
WHERE t.name = 'Chak Bazar' AND t.level = 'thana'
AND NOT EXISTS (
  SELECT 1 FROM locations WHERE name = 'Urdu Road' AND level = 'zone' AND parent_id = t.id
);

-- Sub-Zone: Member Goli (under Zone Lalbag)
INSERT INTO locations (name, level, parent_id)
SELECT 'Member Goli', 'sub_zone', z.id
FROM locations z
WHERE z.name = 'Lalbag' AND z.level = 'zone'
AND NOT EXISTS (
  SELECT 1 FROM locations WHERE name = 'Member Goli' AND level = 'sub_zone' AND parent_id = z.id
);

-- Sub-Zone: Chak Circular (under Zone Chak Bazar)
INSERT INTO locations (name, level, parent_id)
SELECT 'Chak Circular', 'sub_zone', z.id
FROM locations z
WHERE z.name = 'Chak Bazar' AND z.level = 'zone'
AND NOT EXISTS (
  SELECT 1 FROM locations WHERE name = 'Chak Circular' AND level = 'sub_zone' AND parent_id = z.id
);

-- Sub-Zone: Khajeewan Sing Lane (under Zone Khajedewan)
INSERT INTO locations (name, level, parent_id)
SELECT 'Khajeewan Sing Lane', 'sub_zone', z.id
FROM locations z
WHERE z.name = 'Khajedewan' AND z.level = 'zone'
AND NOT EXISTS (
  SELECT 1 FROM locations WHERE name = 'Khajeewan Sing Lane' AND level = 'sub_zone' AND parent_id = z.id
);

-- Sub-Zone: Khajedewan 1st Lane (under Zone Khajedewan)
INSERT INTO locations (name, level, parent_id)
SELECT 'Khajedewan 1st Lane', 'sub_zone', z.id
FROM locations z
WHERE z.name = 'Khajedewan' AND z.level = 'zone'
AND NOT EXISTS (
  SELECT 1 FROM locations WHERE name = 'Khajedewan 1st Lane' AND level = 'sub_zone' AND parent_id = z.id
);

-- Sub-Zone: Khajedewan 2nd Lane (under Zone Khajedewan)
INSERT INTO locations (name, level, parent_id)
SELECT 'Khajedewan 2nd Lane', 'sub_zone', z.id
FROM locations z
WHERE z.name = 'Khajedewan' AND z.level = 'zone'
AND NOT EXISTS (
  SELECT 1 FROM locations WHERE name = 'Khajedewan 2nd Lane' AND level = 'sub_zone' AND parent_id = z.id
);

-- TJ/Box: Primary School TJ/Box (under Sub-Zone Member Goli)
INSERT INTO locations (name, level, parent_id)
SELECT 'Primary School TJ/Box', 'tj_box', s.id
FROM locations s
WHERE s.name = 'Member Goli' AND s.level = 'sub_zone'
AND NOT EXISTS (
  SELECT 1 FROM locations WHERE name = 'Primary School TJ/Box' AND level = 'tj_box' AND parent_id = s.id
);

-- TJ/Box: Bombay TJ (under Sub-Zone Chak Circular)
INSERT INTO locations (name, level, parent_id)
SELECT 'Bombay TJ', 'tj_box', s.id
FROM locations s
WHERE s.name = 'Chak Circular' AND s.level = 'sub_zone'
AND NOT EXISTS (
  SELECT 1 FROM locations WHERE name = 'Bombay TJ' AND level = 'tj_box' AND parent_id = s.id
);

-- Sub-Zone: Dhakeshwary Road (under Zone Lalbag)
INSERT INTO locations (name, level, parent_id)
SELECT 'Dhakeshwary Road', 'sub_zone', z.id
FROM locations z
WHERE z.name = 'Lalbag' AND z.level = 'zone'
AND NOT EXISTS (
  SELECT 1 FROM locations WHERE name = 'Dhakeshwary Road' AND level = 'sub_zone' AND parent_id = z.id
);

-- Zone: Fari Goli (under Thana Chak Bazar)
INSERT INTO locations (name, level, parent_id)
SELECT 'Fari Goli', 'zone', t.id
FROM locations t
WHERE t.name = 'Chak Bazar' AND t.level = 'thana'
AND NOT EXISTS (
  SELECT 1 FROM locations WHERE name = 'Fari Goli' AND level = 'zone' AND parent_id = t.id
);

-- Sub-Zone: Hazi Rahim Box Lane (under Zone Fari Goli)
INSERT INTO locations (name, level, parent_id)
SELECT 'Hazi Rahim Box Lane', 'sub_zone', z.id
FROM locations z
WHERE z.name = 'Fari Goli' AND z.level = 'zone'
AND NOT EXISTS (
  SELECT 1 FROM locations WHERE name = 'Hazi Rahim Box Lane' AND level = 'sub_zone' AND parent_id = z.id
);

-- Sub-Zone: Gour-E Sundor Ray Lane (under Zone Chadnighat)
INSERT INTO locations (name, level, parent_id)
SELECT 'Gour-E Sundor Ray Lane', 'sub_zone', z.id
FROM locations z
WHERE z.name = 'Chadnighat' AND z.level = 'zone'
AND NOT EXISTS (
  SELECT 1 FROM locations WHERE name = 'Gour-E Sundor Ray Lane' AND level = 'sub_zone' AND parent_id = z.id
);

-- Sub-Zone: KB Roudro Road (under Zone Chadnighat)
INSERT INTO locations (name, level, parent_id)
SELECT 'KB Roudro Road', 'sub_zone', z.id
FROM locations z
WHERE z.name = 'Chadnighat' AND z.level = 'zone'
AND NOT EXISTS (
  SELECT 1 FROM locations WHERE name = 'KB Roudro Road' AND level = 'sub_zone' AND parent_id = z.id
);
