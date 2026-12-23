import { Camera, MeshBuilder, SceneNode, createEnvironment, mixColor, srgbColor,
  type RendererApi, type MeshHandle, type Vec3 } from '@driftengine/core';
import { GOAL, TICKS, row, type Round } from './round.ts';

const cyan = color(0x53f7ff), pink = color(0xff427b), gold = color(0xffca42);
const dark = color(0x221c49), white = color(0xfbf6ff);
const laneWidth = 2.4, spacing = 12;

function color(hex: number) {
  return srgbColor((hex >> 16) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255);
}

// Bake the sky, ridges and road into one static mesh. All coordinates are in metres.
function landscape() {
  const m = new MeshBuilder();
  const night = color(0x121e50), dusk = color(0xff638a);
  for (let i = 0; i < 80; i++) {
    m.addQuad([-260, i - 8, -110], [260, i - 8, -110], [260, i - 7, -110], [-260, i - 7, -110],
      mixColor(dusk, night, 1 - Math.exp(-i / 9)));
  }
  for (let i = 1; i <= 320; i++) {
    m.addBox([96 * Math.sin(i * 73), 8 + i * 17 % 40, -104], [0.08, 0.08, 0.04], white, 1);
  }
  // A striped sun. Its lower bands are visible through the pass.
  const edge = (y: number) => Math.sqrt(121.01 - y * y);
  for (let i = -11; i < 11; i++) {
    if (i < 0 && i % 3 === 0) continue;
    const a = edge(i), b = edge(i + 1);
    m.addQuad([-a, i + 7, -90], [a, i + 7, -90], [b, i + 8, -90], [-b, i + 8, -90],
      mixColor(pink, gold, (i + 11) / 22), 0.4);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 34; i++) {
      const z = -68 + i * 2;
      const x = side * (11.4 + 6 * (1 + Math.sin(i * 4 + side)));
      const peak: Vec3 = [x, 1.5 + 6.2 * (0.5 + 0.5 * Math.sin(i * 9 + side)), z];
      const foot: Vec3 = [x, -2, z + 5];
      const tint = (34 - i) / 34;
      m.addQuad([x - 7, -2, z], foot, peak, peak, mixColor(dark, color(0xad458a), tint));
      m.addQuad(foot, [x + 7, -2, z], peak, peak, mixColor(color(0x101433), color(0x542673), tint));
    }
    m.addBox([side * 3.64, 0, -35], [0.06, 0.08, 45], cyan, 0.65);
    m.addBox([side * 3.9, -0.03, -35], [0.18, 0.08, 45], color(0x594fa9));
  }
  m.addBox([0, -0.15, -35], [3.6, 0.15, 45], dark);
  m.addBox([0, -2.2, -30], [160, 0.2, 60], color(0x542673));
  return m;
}

function ship() {
  const m = new MeshBuilder();
  m.addCapsule([0, 0, 0], 0.32, 0.04, white);
  m.addSphere([0, 0.21, 0], 0.24, color(0x2d4385));
  for (const side of [-1, 1]) {
    const x = side * 0.47;
    m.addOrientedBox([x, 0, 0.08], [0.18, 0.11, 0.61], [-x, 0, -1], white);
    m.addBox([x, 0.02, 0.38], [0.21, 0.13, 0.33], color(0x4261dd));
    m.addBox([x, 0.02, 0.72], [0.16, 0.075, 0.04], cyan, 2);
    m.addBox([x * 1.28, 0.16, 0.48], [0.035, 0.18, 0.22], pink, 0.2);
  }
  return m;
}

function star() {
  const m = new MeshBuilder();
  const point = (i: number): Vec3 => {
    const radius = i % 2 ? 0.34 : 0.7;
    return [Math.sin(i * Math.PI / 5) * radius, Math.cos(i * Math.PI / 5) * radius, 0];
  };
  for (let i = 0; i < 10; i++) {
    m.addQuad(point(i + 1), point(i), [0, 0, 0.19], [0, 0, 0.19], i % 2 ? gold : color(0xffed87), 0.6);
  }
  return m;
}

export function createScene(renderer: RendererApi, canvas: HTMLCanvasElement) {
  const camera = new Camera();
  const light = createEnvironment({
    directionalDir: [0.3, 0.8, 0.5], directionalColor: color(0xffeaff),
    ambient: color(0xafa7ee), ambientGround: color(0x7969b2), emissiveGain: 1, fogDensity: 0,
  });
  const mesh = (m: MeshBuilder) => renderer.createMesh(m.build());
  const world = mesh(landscape()), player = mesh(ship()), prize = mesh(star());
  const obstacle = mesh(new MeshBuilder()
    .addBox([0, 0.44, 0], [1, 0.44, 0.22], color(0x821d55))
    .addBox([0, 0.81, 0], [1, 0.08, 0.23], pink, 1)
    .addBox([0, 0.14, 0], [1, 0.06, 0.23], pink, 1));
  const marks = new MeshBuilder();
  for (let z = -72; z < 12; z += 3) {
    for (const x of [-1.2, 1.2]) marks.addBox([x, 0.01, z], [0.028, 0.01, 0.86], color(0x9c83ea));
    marks.addBox([0, 0.004, z], [3.6, 0.004, 0.012], color(0x4a377c));
  }
  const stripes = mesh(marks);
  const beacon = mesh(new MeshBuilder()
    .addBox([0, 0.44, 0], [0.065, 0.44, 0.065], dark)
    .addBox([0, 0.84, 0], [0.07, 0.15, 0.07], cyan, 1));
  const lamp = mesh(new MeshBuilder().addBox([0, 0, 0], [0.058, 0.036, 0.04], gold, 1));
  const node = new SceneNode();
  function draw(mesh: MeshHandle, x: number, y: number, z: number, angle = 0) {
    node.setPosition(x, y, z);
    node.setRotationAxisAngle(0, 0, 1, angle);
    node.updateWorld();
    renderer.drawMesh(mesh, node.worldMatrix);
  }

  return (game: Round, alpha: number) => {
    const aspect = canvas.width / (canvas.height || 1);
    const zoom = Math.max(1, 1.07 / aspect);
    camera.position[1] = 3.5 * zoom;
    camera.position[2] = 1 + 7.55 * zoom;
    camera.fovYDeg = 54;
    camera.lookAt(0, 0, 1 - 9.3 * zoom);
    camera.updateMatrices(aspect);
    const t = game.ticks + (game.mode === 'running' ? alpha : 0);
    const progress = t / TICKS;
    renderer.beginFrame(dark);
    renderer.bindMeshPass(camera, light);
    draw(world, 0, 0, 0);
    draw(stripes, 0, 0, (progress * spacing) % 3);
    for (let i = Math.floor(progress); i < Math.floor(progress) + 5; i++) {
      const { star, wall } = row(i);
      const z = 1 - (i + 1 - progress) * spacing;
      draw(prize, star * laneWidth, 0.92, z, 0.15 * Math.sin(i + t / 18));
      draw(obstacle, wall * laneWidth, 0, z);
      draw(beacon, -3.84, 0, z + 4);
      draw(beacon, 3.84, 0, z + 4);
    }
    const x = game.lane * laneWidth;
    draw(player, x, 0.56, 1, game.mode === 'crashed' ? -1.1 : 0);
    for (let i = 0; i < game.score; i++) draw(lamp, x + (i - (GOAL - 1) / 2) * 0.16, 0.23, 1.78);
    renderer.endFrame();
  };
}
