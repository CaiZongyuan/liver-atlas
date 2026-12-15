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
      if (info.path) {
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
    if (info.path) {
      cursor.position.copy(info.path[info.step]).sub(info.path[0]);
      cursor.visible = info.trace;
    } else {
      if (face) face.visible = info.visible;
      if (bridge) bridge.visible = info.visible;
    }
  }
  return { update, clear };
}
