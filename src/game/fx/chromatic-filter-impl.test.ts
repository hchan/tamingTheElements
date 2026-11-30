import { beforeEach, describe, expect, it, vi } from 'vitest';

// Fake Phaser: just enough base classes to evaluate the module without a GPU.
const shaderCtor = vi.hoisted(() => vi.fn());
vi.mock('phaser', () => {
  class Controller {
    constructor(
      public camera: unknown,
      public name: string,
    ) {}
  }
  class BaseFilterShader {
    programManager = { setUniform: vi.fn() };
    constructor(...args: unknown[]) {
      shaderCtor(...args);
    }
  }
  return {
    default: {
      Filters: { Controller },
      Renderer: { WebGL: { RenderNodes: { BaseFilterShader } } },
    },
  };
});

import { addChromaticSplit, CHROMATIC_NODE, ChromaticSplit } from './chromatic-filter-impl';

function fakeScene(renderNodes?: { _nodes: Record<string, unknown>; addNode: ReturnType<typeof vi.fn> }) {
  const add = vi.fn();
  const camera = { filters: { external: { add } } };
  const scene = { sys: { game: { renderer: { renderNodes } } }, cameras: { main: camera } };
  return { scene: scene as never, add, camera };
}

function makeNodes() {
  const nodes = {
    _nodes: {} as Record<string, unknown>,
    addNode: vi.fn((name: string, node: unknown) => {
      nodes._nodes[name] = node;
    }),
  };
  return nodes;
}

describe('chromatic-filter-impl', () => {
  beforeEach(() => shaderCtor.mockClear());

  it('ChromaticSplit starts at zero amount and binds to the camera and node name', () => {
    const camera = {} as never;
    const c = new ChromaticSplit(camera);
    expect(c.amount).toBe(0);
    expect((c as unknown as { camera: unknown }).camera).toBe(camera);
    expect((c as unknown as { name: string }).name).toBe(CHROMATIC_NODE);
  });

  it('returns undefined and touches nothing without WebGL render nodes', () => {
    const { scene, add } = fakeScene(undefined);
    expect(addChromaticSplit(scene)).toBeUndefined();
    expect(add).not.toHaveBeenCalled();
  });

  it('registers the render node once per renderer and adds a controller each call', () => {
    const nodes = makeNodes();
    const a = fakeScene(nodes);
    const f1 = addChromaticSplit(a.scene);
    const f2 = addChromaticSplit(a.scene);
    expect(f1).toBeInstanceOf(ChromaticSplit);
    expect(f2).not.toBe(f1);
    expect(nodes.addNode).toHaveBeenCalledTimes(1);
    expect(nodes.addNode.mock.calls[0]?.[0]).toBe(CHROMATIC_NODE);
    expect(a.add).toHaveBeenCalledTimes(2);
    expect(a.add).toHaveBeenCalledWith(f1);
  });

  it('builds the render node with the fragment shader declaring the amount uniform', () => {
    const nodes = makeNodes();
    addChromaticSplit(fakeScene(nodes).scene);
    const [name, manager, vert, frag] = shaderCtor.mock.calls[0] as [string, unknown, unknown, string];
    expect(name).toBe(CHROMATIC_NODE);
    expect(manager).toBe(nodes);
    expect(vert).toBeUndefined();
    expect(frag).toContain('uniform float amount;');
    expect(frag).toContain('#pragma phaserTemplate(shaderName)');
    expect(frag).toContain('#pragma phaserTemplate(fragmentHeader)');
  });

  it('maps controller.amount to the amount uniform in setupUniforms', () => {
    const nodes = makeNodes();
    addChromaticSplit(fakeScene(nodes).scene);
    const node = nodes._nodes[CHROMATIC_NODE] as {
      programManager: { setUniform: ReturnType<typeof vi.fn> };
      setupUniforms(c: ChromaticSplit): void;
    };
    const c = new ChromaticSplit({} as never);
    c.amount = 0.015;
    node.setupUniforms(c);
    expect(node.programManager.setUniform).toHaveBeenCalledWith('amount', 0.015);
  });
});
