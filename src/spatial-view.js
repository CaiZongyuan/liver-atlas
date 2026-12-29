import * as T from "three";

// All image coordinates are K,J,I. The mesh origin is the liver centroid.
export function worldPoint(pos, sp, origin) {
  const [k, j, i] = pos.map((n, d) => (n - origin[d]) * sp[d]);
  return new T.Vector3(i, k, -j);
}
export function overlays(model, center) {
  const group = new T.Group();
  group.position.copy(center).negate();
  model.add(group);
  function clear() {
    for (const obj of [...group.children]) {
      obj.geometry?.dispose();
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material?.dispose();
      group.remove(obj);
    }
  }
  function dots(pts, color, size, order, opacity = 1) {
    if (!pts.length) return;
    const cloud = new T.Points(
      new T.BufferGeometry().setFromPoints(pts),
      new T.PointsMaterial({
        size,
        color,
        transparent: true,
        opacity,
        depthTest: false,
        depthWrite: false,
        sizeAttenuation: false,
      }),
    );
    cloud.renderOrder = order;
    group.add(cloud);
    return cloud;
  }
  function line(points, color, order) {
    if (points.length < 2) return;
    const path = new T.Line(
      new T.BufferGeometry().setFromPoints(points),
      new T.LineBasicMaterial({
        color,
        depthTest: false,
        transparent: true,
        depthWrite: false,
      }),
    );
    path.renderOrder = order;
    group.add(path);
    return path;
  }
  let last = null,
    cursor,
    face,
    bridge,
    sheetMesh,
    sheetGrid,
    sheetBorders,
    ctrlOuter,
    ctrlInner,
    sheetCursor;

  function updateBezier(b) {
    const {
      x0,
      y0,
      y1,
      z0,
      z1,
      offset = 0,
      delta = 0,
      sp,
      origin,
      showControls = true,
      cursorPt = null,
    } = b;
    const N = 24;
    const toVec = (u, v) => {
      const yMm = y0 + u * (y1 - y0);
      const zMm = z0 + v * (z1 - z0);
      const xMm = x0 + offset + delta * 9 * u * (1 - u) * v * (1 - v);
      return new T.Vector3(
        xMm - origin[2] * sp[2],
        zMm - origin[0] * sp[0],
        -(yMm - origin[1] * sp[1]),
      );
    };

    if (!sheetMesh) {
      clear();
      // 1. Translucent green curved surgical sheet
      const geom = new T.BufferGeometry();
      const pos = new Float32Array((N + 1) * (N + 1) * 3);
      const idx = [];
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const a = r * (N + 1) + c;
          const b0 = a + 1;
          const c0 = a + (N + 1);
          const d = c0 + 1;
          idx.push(a, b0, c0, b0, d, c0);
        }
      }
      geom.setAttribute("position", new T.BufferAttribute(pos, 3));
      geom.setIndex(idx);
      sheetMesh = new T.Mesh(
        geom,
        new T.MeshPhongMaterial({
          color: 0x26c485,
          transparent: true,
          opacity: 0.44,
          side: T.DoubleSide,
          depthWrite: false,
          shininess: 18,
        }),
      );
      sheetMesh.renderOrder = 3;
      group.add(sheetMesh);

      // 2. Interior 4x4 grid lines (u = 1/3, 2/3 and v = 1/3, 2/3)
      const gridGeom = new T.BufferGeometry();
      gridGeom.setAttribute(
        "position",
        new T.BufferAttribute(new Float32Array(4 * N * 2 * 3), 3),
      );
      sheetGrid = new T.LineSegments(
        gridGeom,
        new T.LineBasicMaterial({
          color: 0x10553b,
          transparent: true,
          opacity: 0.55,
        }),
      );
      sheetGrid.renderOrder = 4;
      group.add(sheetGrid);

      // 3. Four-quadrant Slicer-Liver colored orientation borders
      // Cyan (top-left), Orange (top-right), Purple (bottom-left), Bright Green (bottom-right)
      const borderSpecs = [
        { color: 0x2fd4d4, segs: 2 },
        { color: 0xf07c19, segs: 2 },
        { color: 0x9b3be8, segs: 2 },
        { color: 0x27d93a, segs: 2 },
      ];
      sheetBorders = borderSpecs.map(({ color }) => {
        const g = new T.BufferGeometry();
        g.setAttribute(
          "position",
          new T.BufferAttribute(new Float32Array((N + 1) * 3), 3),
        );
        const l = new T.Line(
          g,
          new T.LineBasicMaterial({ color, depthTest: false }),
        );
        l.renderOrder = 7;
        group.add(l);
        return l;
      });

      // 4. 16 pink control spheres (12 outer + 4 inner)
      const makeSpheres = (count, radius, color) => {
        const m = new T.InstancedMesh(
          new T.SphereGeometry(radius, 14, 12),
          new T.MeshPhongMaterial({ color, shininess: 40 }),
          count,
        );
        m.renderOrder = 6;
        group.add(m);
        return m;
      };
      ctrlOuter = makeSpheres(12, 3.0, 0xd9879b);
      ctrlInner = makeSpheres(4, 4.1, 0xff5e98);

      // 5. Glowing yellow 3D cursor sphere (used by Lesson 14 Resectogram)
      sheetCursor = new T.Mesh(
        new T.SphereGeometry(4.4, 16, 14),
        new T.MeshBasicMaterial({ color: 0xffcf38, depthTest: false }),
      );
      sheetCursor.renderOrder = 9;
      sheetCursor.visible = false;
      group.add(sheetCursor);
    }

    // Update curved sheet vertices
    const pArr = sheetMesh.geometry.attributes.position.array;
    let ptr = 0;
    for (let r = 0; r <= N; r++) {
      const v = r / N;
      for (let c = 0; c <= N; c++) {
        const p = toVec(c / N, v);
        pArr[ptr++] = p.x;
        pArr[ptr++] = p.y;
        pArr[ptr++] = p.z;
      }
    }
    sheetMesh.geometry.attributes.position.needsUpdate = true;
    sheetMesh.geometry.computeVertexNormals();

    // Update interior 4x4 grid lines
    const gArr = sheetGrid.geometry.attributes.position.array;
    let gp = 0;
    for (const fixed of [1 / 3, 2 / 3]) {
      for (let s = 0; s < N; s++) {
        const a = toVec(fixed, s / N);
        const b1 = toVec(fixed, (s + 1) / N);
        gArr[gp++] = a.x;
        gArr[gp++] = a.y;
        gArr[gp++] = a.z;
        gArr[gp++] = b1.x;
        gArr[gp++] = b1.y;
        gArr[gp++] = b1.z;
      }
      for (let s = 0; s < N; s++) {
        const a = toVec(s / N, fixed);
        const b1 = toVec((s + 1) / N, fixed);
        gArr[gp++] = a.x;
        gArr[gp++] = a.y;
        gArr[gp++] = a.z;
        gArr[gp++] = b1.x;
        gArr[gp++] = b1.y;
        gArr[gp++] = b1.z;
      }
    }
    sheetGrid.geometry.attributes.position.needsUpdate = true;

    // Update 4 colored quadrant L-shaped borders:
    // 0: Cyan (u=0 v=0.5..1 -> u=0..0.5 v=1)
    // 1: Orange (u=0.5..1 v=1 -> u=1 v=1..0.5)
    // 2: Purple (u=0 v=0.5..0 -> u=0..0.5 v=0)
    // 3: Bright Green (u=0.5..1 v=0 -> u=1 v=0..0.5)
    const half = N / 2;
    const fillBorder = (lineObj, sampleFn) => {
      const arr = lineObj.geometry.attributes.position.array;
      for (let i = 0; i <= N; i++) {
        const [u, v] = sampleFn(i);
        const p = toVec(u, v);
        arr[i * 3] = p.x;
        arr[i * 3 + 1] = p.y;
        arr[i * 3 + 2] = p.z;
      }
      lineObj.geometry.attributes.position.needsUpdate = true;
    };
    fillBorder(sheetBorders[0], (i) =>
      i <= half ? [0, 0.5 + (i / half) * 0.5] : [((i - half) / half) * 0.5, 1],
    );
    fillBorder(sheetBorders[1], (i) =>
      i <= half
        ? [0.5 + (i / half) * 0.5, 1]
        : [1, 1 - ((i - half) / half) * 0.5],
    );
    fillBorder(sheetBorders[2], (i) =>
      i <= half ? [0, 0.5 - (i / half) * 0.5] : [((i - half) / half) * 0.5, 0],
    );
    fillBorder(sheetBorders[3], (i) =>
      i <= half ? [0.5 + (i / half) * 0.5, 0] : [1, ((i - half) / half) * 0.5],
    );

    // Update 16 control spheres (show control points at exact 4x4 lattice!)
    ctrlOuter.visible = showControls;
    ctrlInner.visible = showControls;
    if (showControls) {
      const dummy = new T.Object3D();
      let oi = 0,
        ii = 0;
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const inner = (r === 1 || r === 2) && (c === 1 || c === 2);
          const u = c / 3;
          const v = r / 3;
          const yMm = y0 + u * (y1 - y0);
          const zMm = z0 + v * (z1 - z0);
          const xMm = x0 + offset + (inner ? delta : 0);
          dummy.position.set(
            xMm - origin[2] * sp[2],
            zMm - origin[0] * sp[0],
            -(yMm - origin[1] * sp[1]),
          );
          dummy.updateMatrix();
          if (inner) ctrlInner.setMatrixAt(ii++, dummy.matrix);
          else ctrlOuter.setMatrixAt(oi++, dummy.matrix);
        }
      }
      ctrlOuter.instanceMatrix.needsUpdate = true;
      ctrlInner.instanceMatrix.needsUpdate = true;
    }

    if (cursorPt) {
      sheetCursor.position.copy(cursorPt);
      sheetCursor.visible = true;
    } else {
      sheetCursor.visible = false;
    }
  }

  function update(info) {
    if (!info) return;
    if (info.bezier) {
      updateBezier(info.bezier);
      return;
    }
    if (last !== info) {
      clear();
      last = info;
      if (info.cut) {
        const surface = dots(info.cut, 0x208478, 3, 3, 0.55);
        if (surface) surface.userData.cut = true;
        dots(info.cross, 0xbb1c3d, 6, 6);
        cursor = dots([info.point], 0xffcf38, 12, 8);
      } else if (info.edges) {
        if (info.cutCloud) {
          const cut = dots(info.cutCloud, 0x258d80, 3, 3, 0.58);
          if (cut) cut.userData.cut = true;
          dots(info.cross, 0xc43257, 6, 7);
        }
        info.edges.forEach((points, index) => {
          const selected = index === info.index;
          const color = selected
            ? 0x087f70
            : info.crossed?.has(index)
              ? 0xd9413e
              : 0x343b54;
          const path = line(points, color, selected ? 6 : 3);
          path.userData.edge = index;
          if (selected) dots(points, color, 4, 6);
        });
        if (info.comparison) line(info.comparison, 0xc14285, 8);
        if (info.surface) dots(info.surface, 0x21766c, 2, 2, 0.35);
        if (info.pair) line(info.pair, 0xdd8212, 7);
        cursor = dots([info.point], 0xffbf36, 10, 10);
      } else if (info.path) {
        line(info.path, 0x183539, 4);
        dots(info.path, 0x163739, 2, 4);
        dots(info.missing, 0xd9413e, 4, 5);
        line(info.pair, 0x16120a, 7);
        dots(info.pair, 0x171b20, 10, 7);
        dots([info.pair[0]], 0xffbf36, 6, 8);
        dots([info.pair[1]], 0x71f9eb, 5, 9);
        dots(info.near, 0xff7e3c, 2.3, 3, 0.72);
        dots(info.shell, 0xe6ae33, 1.3, 3, 0.24);
        cursor = dots([info.path[0]], 0x087f70, 9, 10);
      } else {
        face = dots(info.surface, 0x48433a, 1.7, 3, 0.4);
        bridge = dots(info.cross, 0x932043, 4, 4, 0.88);
      }
    }
    if (info.edges || info.cut) {
      cursor.position.copy(info.current).sub(info.point);
    } else if (info.path) {
      cursor.position.copy(info.path[info.step]).sub(info.path[0]);
      cursor.visible = info.trace;
    } else {
      if (face) face.visible = info.visible;
      if (bridge) bridge.visible = info.visible;
    }
  }
  return {
    update,
    clear,
    cuts: () => group.children.filter((obj) => obj.userData.cut),
    paths: () =>
      group.children.filter((obj) => obj.userData.edge !== undefined),
  };
}
