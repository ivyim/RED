import * as T from 'three'

function cherry(hand) {
  const shape = new T.SphereGeometry(1, 128, 96)
  const pos = shape.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    const r = Math.hypot(x, z), a = Math.atan2(z, x)
    const lobe = .025 * Math.cos(3 * a + hand * .7) + .017 * Math.sin(2 * a)
    const wave = .014*Math.sin(4.4*x+hand*1.3)*Math.sin(3.6*z-2.4*y)
    const belly = 1 + (hand < 0 ? .22 : .115)*y + r*lobe + wave
    // An oblique, oval bowl with a lower front lip reveals the stem seat.
    const upper = Math.max(y, 0)
    const u = x + hand*.045 - .16*z
    const v = z + .035 + hand*.09*x
    const bowl = 3.7*u*u + 5.6*v*v
    const dimple = (.61 + .045*hand)*Math.exp(-bowl)*upper**1.5
    const shoulder = upper**2 * (.14*(x*x-z*z) - .17*z + .06*hand*x*z)
    const tip = hand < 0 && y < 0 ? .098 * Math.exp(-23 * ((x+.06)**2 + z*z)) : 0
    pos.setXYZ(i, x * belly + hand * .052 * y + .034*y*y*hand, .98 * y - dimple + shoulder - tip + .094 * x * hand + .085 * Math.cos(2*a+.4*hand) * r * Math.max(y,0)**2 + wave*.5, z * belly * .91)
  }
  shape.computeVertexNormals()
  // Match normals across the duplicate UV seam and pole vertices.
  const normals = shape.attributes.normal
  for (let j = 0; j <= 96; j++) {
    const first = j * 129, last = first + 128
    if (j === 0 || j === 96) {
      for (let i = first; i <= last; i++) normals.setXYZ(i, 0, j === 0 ? 1 : -1, 0)
    } else {
      const n = new T.Vector3().fromBufferAttribute(normals, first).add(new T.Vector3().fromBufferAttribute(normals, last)).normalize()
      normals.setXYZ(first, n.x, n.y, n.z)
      normals.setXYZ(last, n.x, n.y, n.z)
    }
  }
  return shape
}

function stem(points, hand) {
  const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)))
  const segments = 100, sides = 32
  const geometry = new T.TubeGeometry(path, segments, 1, sides, false)
  const pos = geometry.attributes.position
  for (let j = 0; j <= segments; j++) {
    const t = j / segments, center = path.getPointAt(t)
    const radius = .073 + .106 * Math.exp(-19*t) + .082 * Math.exp(-7*(1-t)) + .013 * Math.sin(Math.PI*t)
    for (let k = 0; k <= sides; k++) {
      const i = j * (sides + 1) + k
      const p = new T.Vector3().fromBufferAttribute(pos, i).sub(center)
      p.multiplyScalar(radius * (1 + .046 * Math.sin(3*k/sides*Math.PI*2 + hand*t*4))).add(center)
      pos.setXYZ(i, p.x, p.y, p.z)
    }
  }
  geometry.computeVertexNormals()
  return geometry
}

export function sculpture(fruitGlass, stemGlass) {
  const group = new T.Group()
  for (const hand of [-1, 1]) {
    const fruit = new T.Mesh(cherry(hand), fruitGlass)
    fruit.userData.releasesJuice = true
    fruit.rotation.y = hand < 0 ? -.16 : .37
    fruit.position.set(hand*1.18, -.72, hand * -.055)
    group.add(fruit)
  }
  for (const [i, points] of [
    [[-1.23,-.48,.028],[-1.15,.25,.08],[-.97,.88,.09],[-.68,1.4,.06],[-.29,1.74,.015],[.14,1.94,-.055],[.26,1.98,-.09]],
    [[1.21,-.56,-.105],[1.12,.23,-.06],[.92,.64,-.13],[.59,1.06,-.20],[.31,1.48,-.17],[.22,1.80,-.12],[.26,1.98,-.09]]
  ].entries()) group.add(new T.Mesh(stem(points,i),stemGlass))
  const join = new T.Mesh(new T.SphereGeometry(.139,48,32), stemGlass)
  join.position.set(.26,1.98,-.09)
  group.add(join)
  return group
}
