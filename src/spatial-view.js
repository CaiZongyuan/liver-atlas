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
      obj.geometry.dispose();
      obj.material.dispose();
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
    bridge;
  function update(info) {
    if (!info) return;
    if (last !== info) {
      clear();
      last = info;
      if (info.cut) {
        const surface = dots(info.cut, 0x208478, 3, 3, 0.55);
        if (surface) surface.userData.cut = true;
        dots(info.cross, 0xbb1c3d, 6, 6);
        cursor = dots([info.point], 0xffcf38, 12, 8);
      } else if (info.edges) {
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
