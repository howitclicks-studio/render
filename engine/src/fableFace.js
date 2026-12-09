// Procedural face details and hair for a +Y-up, +Z-forward head.

function tube(THREE, points, radius, material, closed = false, segments = 28) {
  const curve = new THREE.CatmullRomCurve3(points, closed, 'catmullrom', 0.5);
  return new THREE.Mesh(
    new THREE.TubeGeometry(curve, segments, radius, 8, closed),
    material
  );
}

function ellipsoid(THREE, radii, position, material, segments = 24) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(1, segments, Math.max(12, segments / 2)),
    material
  );
  mesh.scale.set(...radii);
  mesh.position.set(...position);
  return mesh;
}

function taperedStroke(THREE, points, radii, material) {
  const group = new THREE.Group();
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1];
    const r = (radii[i] + radii[i + 1]) * 0.5;
    group.add(tube(THREE, [
      a.clone(),
      a.clone().lerp(b, 0.5),
      b.clone()
    ], r, material, false, 10));
  }
  return group;
}

function addHairLock(THREE, group, start, end, width, material, flatten = 0.48) {
  const length = start.distanceTo(end);
  const profile = [
    new THREE.Vector2(width * 0.65, 0),
    new THREE.Vector2(width, length * 0.18),
    new THREE.Vector2(width * 0.76, length * 0.62),
    new THREE.Vector2(width * 0.30, length * 0.88),
    new THREE.Vector2(0.0003, length)
  ];
  const mesh = new THREE.Mesh(
    new THREE.LatheGeometry(profile, 12),
    material
  );
  mesh.position.copy(start);
  mesh.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    end.clone().sub(start).normalize()
  );
  mesh.scale.z = flatten;
  group.add(mesh);
  return mesh;
}

export function buildFaceDetails(THREE, mats, opts = {}) {
  const root = new THREE.Group();
  root.name = 'faceDetails';

  const female = !!opts.female;
  const child = !!opts.child;
  const eyeScale = child ? 1.13 : 1;
  const noseScale = child ? 0.82 : 1;
  const browRadius = female ? 0.0019 : child ? 0.0022 : 0.0028;
  const skinShade = mats.skinShade || mats.skin;

  // Slim nose bridge, rounded tip and soft nostril wings.
  const bridge = ellipsoid(
    THREE,
    [0.009 * noseScale, 0.026 * noseScale, 0.008 * noseScale],
    [0, 0.088, 0.097],
    mats.skin,
    28
  );
  bridge.rotation.x = -0.12;
  root.add(bridge);

  root.add(ellipsoid(
    THREE,
    [0.0155, 0.0115, 0.015].map(v => v * noseScale),
    [0, 0.066, 0.106],
    mats.skin,
    28
  ));

  for (const side of [-1, 1]) {
    root.add(ellipsoid(
      THREE,
      [0.0065, 0.005, 0.0065].map(v => v * noseScale),
      [side * 0.0105 * noseScale, 0.063, 0.1015],
      mats.skin,
      22
    ));
    root.add(ellipsoid(
      THREE,
      [0.0036, 0.0016, 0.0028].map(v => v * noseScale),
      [side * 0.006 * noseScale, 0.0605, 0.111],
      skinShade,
      16
    ));
  }

  // Almond sockets, eyelid rims and lashes.
  for (const side of [-1, 1]) {
    const cx = side * 0.035;
    const hw = 0.023 * eyeScale;
    const hh = 0.0105 * eyeScale;
    const z = 0.091;

    const almond = [
      new THREE.Vector3(cx - hw, 0.110, z),
      new THREE.Vector3(cx - hw * 0.48, 0.110 + hh, z + 0.001),
      new THREE.Vector3(cx, 0.113 + hh * 0.72, z + 0.0015),
      new THREE.Vector3(cx + hw * 0.50, 0.110 + hh * 0.82, z + 0.001),
      new THREE.Vector3(cx + hw, 0.110, z),
      new THREE.Vector3(cx + hw * 0.48, 0.110 - hh * 0.72, z + 0.001),
      new THREE.Vector3(cx, 0.109 - hh * 0.62, z + 0.001),
      new THREE.Vector3(cx - hw * 0.50, 0.110 - hh * 0.68, z + 0.001)
    ];
    root.add(tube(THREE, almond, 0.0015, skinShade, true, 36));

    const upper = almond.slice(0, 5);
    const lower = [almond[4], almond[5], almond[6], almond[7], almond[0]];
    root.add(tube(THREE, upper, 0.0022, mats.skin, false, 24));
    root.add(tube(THREE, lower, 0.00135, mats.skin, false, 24));

    const lashZ = z + 0.0026;
    root.add(tube(THREE, upper.map(p =>
      new THREE.Vector3(p.x, p.y + 0.0005, lashZ)
    ), female ? 0.00115 : 0.0008, mats.lash, false, 24));

    const lashCount = female ? 5 : 2;
    for (let i = 0; i < lashCount; i++) {
      const t = 0.18 + i * 0.64 / Math.max(1, lashCount - 1);
      const x = THREE.MathUtils.lerp(cx - hw, cx + hw, t);
      const arch = Math.sin(t * Math.PI);
      const y = 0.111 + hh * arch;
      const outward = (x - cx) * 0.12;
      root.add(tube(THREE, [
        new THREE.Vector3(x, y, lashZ),
        new THREE.Vector3(
          x + outward,
          y + (female ? 0.0065 : 0.0035),
          lashZ + (female ? 0.003 : 0.0015)
        )
      ], 0.00048, mats.lash, false, 6));
    }
  }

  // Independently movable arched eyebrows.
  for (const side of [-1, 1]) {
    const cx = side * 0.035;
    const points = [
      new THREE.Vector3(cx - 0.024, 0.139, 0.084),
      new THREE.Vector3(cx - 0.011, 0.148, 0.087),
      new THREE.Vector3(cx + 0.005, 0.150, 0.088),
      new THREE.Vector3(cx + 0.021, 0.143, 0.086)
    ];
    const ordered = side < 0 ? points.slice().reverse() : points;
    const brow = taperedStroke(
      THREE,
      ordered,
      [browRadius * 0.55, browRadius, browRadius * 0.88, browRadius * 0.28],
      mats.brow
    );
    brow.name = side < 0 ? 'browLeft' : 'browRight';
    root.add(brow);
  }

  // Flattened cheekbone and smile-line forms.
  for (const side of [-1, 1]) {
    const cheek = ellipsoid(
      THREE,
      child ? [0.029, 0.020, 0.005] : [0.031, 0.013, 0.004],
      [side * 0.054, child ? 0.066 : 0.071, 0.083],
      skinShade,
      28
    );
    cheek.rotation.z = side * -0.18;
    // cheek patch removed

    // smile lines removed
  }

  // Upper cupid's bow and fuller lower lip with raised smile corners.
  root.add(tube(THREE, [
    new THREE.Vector3(-0.024, 0.028, 0.099),
    new THREE.Vector3(-0.010, 0.031, 0.103),
    new THREE.Vector3(0, 0.027, 0.104),
    new THREE.Vector3(0.010, 0.031, 0.103),
    new THREE.Vector3(0.024, 0.028, 0.099)
  ], female ? 0.0042 : 0.0037, mats.lip, false, 30));

  root.add(tube(THREE, [
    new THREE.Vector3(-0.024, 0.027, 0.099),
    new THREE.Vector3(-0.012, 0.021, 0.103),
    new THREE.Vector3(0, 0.019, 0.104),
    new THREE.Vector3(0.012, 0.021, 0.103),
    new THREE.Vector3(0.024, 0.027, 0.099)
  ], female ? 0.005 : 0.0044, mats.lip, false, 30));

  // Ears: shallow shell, helix, antihelix and lobe.
  for (const side of [-1, 1]) {
    const ear = new THREE.Group();
    ear.name = side < 0 ? 'earLeft' : 'earRight';

    const shell = ellipsoid(
      THREE, [0.006, 0.027, 0.018],
      [side * 0.091, 0.093, -0.002], mats.skin, 24
    );
    ear.add(shell);

    const helix = new THREE.Mesh(
      new THREE.TorusGeometry(0.016, 0.0025, 8, 30),
      mats.skin
    );
    helix.position.set(side * 0.094, 0.096, 0);
    helix.rotation.y = Math.PI / 2;
    helix.scale.set(1, 1.45, 1);
    ear.add(helix);

    ear.add(tube(THREE, [
      new THREE.Vector3(side * 0.096, 0.108, 0.005),
      new THREE.Vector3(side * 0.098, 0.096, 0.009),
      new THREE.Vector3(side * 0.097, 0.083, 0.004)
    ], 0.0018, skinShade, false, 18));

    ear.add(ellipsoid(
      THREE, [0.0065, 0.008, 0.008],
      [side * 0.092, 0.069, 0], mats.skin, 20
    ));
    root.add(ear);
  }

  root.userData.softJaw = female || child;
  return root;
}

export function buildHair(THREE, mat, opts = {}) {
  const root = new THREE.Group();
  root.name = 'hair';
  const style = opts.style || 'manSidePart';
  if (style === 'none') return root;

  // Snug upper cap, kept above the forehead and eyes.
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(1, 48, 28, 0, Math.PI * 2, 0, 1.12),
    mat
  );
  cap.position.set(0, 0.096, -0.004);
  cap.scale.set(0.093, 0.116, 0.105);
  root.add(cap);

  if (style === 'manSidePart') {
    // Close-cut side and rear fade volumes.
    for (const side of [-1, 1]) {
      const fade = ellipsoid(
        THREE, [0.008, 0.050, 0.067],
        [side * 0.084, 0.124, -0.018], mat, 28
      );
      fade.rotation.z = side * 0.08;
      root.add(fade);

      addHairLock(
        THREE, root,
        new THREE.Vector3(side * 0.083, 0.119, 0.029),
        new THREE.Vector3(side * 0.087, 0.076, 0.031),
        0.006, mat, 0.38
      );
    }

    // Layered top volume and side-swept textured fringe.
    for (let i = 0; i < 10; i++) {
      const t = i / 9;
      const sx = -0.050 + t * 0.092;
      const start = new THREE.Vector3(
        sx, 0.190 + Math.sin(t * Math.PI) * 0.017,
        0.025 + Math.sin(t * Math.PI) * 0.018
      );
      const end = new THREE.Vector3(
        sx + 0.030 + t * 0.012,
        0.143 - t * 0.010,
        0.071 + Math.sin(t * Math.PI) * 0.008
      );
      addHairLock(THREE, root, start, end, 0.010 - t * 0.0015, mat);
    }
  } else if (style === 'kid') {
    // Rounded soft mop with short, overlapping front locks.
    for (let i = 0; i < 12; i++) {
      const t = i / 11;
      const angle = THREE.MathUtils.lerp(-1.05, 1.05, t);
      const start = new THREE.Vector3(
        Math.sin(angle) * 0.068,
        0.187 + Math.cos(angle) * 0.016,
        0.030 + Math.cos(angle) * 0.024
      );
      const end = new THREE.Vector3(
        Math.sin(angle) * 0.074,
        0.139 + (i % 3) * 0.004,
        0.077 - Math.abs(Math.sin(angle)) * 0.012
      );
      addHairLock(
        THREE, root, start, end,
        0.0105 + (i % 2) * 0.0015, mat, 0.58
      );
    }

    for (const side of [-1, 1]) {
      root.add(ellipsoid(
        THREE, [0.011, 0.040, 0.057],
        [side * 0.082, 0.139, -0.005], mat, 28
      ));
    }
  }

  return root;
}
