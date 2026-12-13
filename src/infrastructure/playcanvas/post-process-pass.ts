import * as pc from 'playcanvas';
import type { PostProcessSettings } from './post-process-config';

/**
 * Shader de pantalla completa: ojo de pez, aberración cromática, grano y viñeteo.
 * Se escribe en GLSL (WebGL 2) y WGSL (WebGPU). PlayCanvas usa el que corresponda al dispositivo.
 */
const FRAGMENT_GLSL = /* glsl */ `
uniform sampler2D sourceTexture;
uniform float uFisheye;
uniform float uChromatic;
uniform float uGrain;
uniform float uVignette;
uniform float uTime;
varying vec2 uv0;

float hash(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
    vec2 centered = uv0 * 2.0 - 1.0;
    float r2 = dot(centered, centered);

    // Distorsión de barril: los bordes se curvan hacia fuera.
    vec2 distorted = centered * (1.0 + uFisheye * r2) * 0.5 + 0.5;
    vec2 inside = step(vec2(0.0), distorted) * step(distorted, vec2(1.0));
    float mask = inside.x * inside.y;

    // Aberración cromática: cada canal se muestrea con un desplazamiento distinto.
    vec2 shift = centered * uChromatic;
    vec3 color = vec3(
        texture2DLod(sourceTexture, distorted + shift, 0.0).r,
        texture2DLod(sourceTexture, distorted, 0.0).g,
        texture2DLod(sourceTexture, distorted - shift, 0.0).b
    );

    // Grano animado.
    float noise = hash(uv0 * 1024.0 + fract(uTime) * 97.0) - 0.5;
    color += noise * uGrain;

    // Viñeteo.
    float vignette = 1.0 - uVignette * smoothstep(0.4, 1.4, sqrt(r2));

    gl_FragColor = vec4(color * vignette * mask, 1.0);
}
`;

const FRAGMENT_WGSL = /* wgsl */ `
var sourceTexture: texture_2d<f32>;
var sourceTextureSampler: sampler;
uniform uFisheye: f32;
uniform uChromatic: f32;
uniform uGrain: f32;
uniform uVignette: f32;
uniform uTime: f32;
varying uv0: vec2f;

fn hash(p: vec2f) -> f32 {
    return fract(sin(dot(p, vec2f(12.9898, 78.233))) * 43758.5453);
}

fn sampleScene(uv: vec2f) -> vec3f {
    return textureSampleLevel(sourceTexture, sourceTextureSampler, uv, 0.0).rgb;
}

@fragment fn fragmentMain(input: FragmentInput) -> FragmentOutput {
    var output: FragmentOutput;

    let centered = input.uv0 * 2.0 - 1.0;
    let r2 = dot(centered, centered);

    let distorted = centered * (1.0 + uniform.uFisheye * r2) * 0.5 + 0.5;
    let inside = step(vec2f(0.0), distorted) * step(distorted, vec2f(1.0));
    let mask = inside.x * inside.y;

    let shift = centered * uniform.uChromatic;
    let color = vec3f(
        sampleScene(distorted + shift).r,
        sampleScene(distorted).g,
        sampleScene(distorted - shift).b
    );

    let noise = hash(input.uv0 * 1024.0 + fract(uniform.uTime) * 97.0) - 0.5;
    let grained = color + noise * uniform.uGrain;

    let vignette = 1.0 - uniform.uVignette * smoothstep(0.4, 1.4, sqrt(r2));

    output.color = vec4f(grained * vignette * mask, 1.0);
    return output;
}
`;

/**
 * Pase que toma la textura de color de la escena y la dibuja en la pantalla con el post-proceso.
 * Debe ejecutarse una vez por frame, después de que la cámara renderice a la textura.
 */
export class PostProcessPass extends pc.RenderPassShaderQuad {
  private readonly sourceTexture: pc.Texture;
  private readonly settings: PostProcessSettings;
  private time = 0;

  private readonly sourceTextureId: pc.ScopeId;
  private readonly fisheyeId: pc.ScopeId;
  private readonly chromaticId: pc.ScopeId;
  private readonly grainId: pc.ScopeId;
  private readonly vignetteId: pc.ScopeId;
  private readonly timeId: pc.ScopeId;

  constructor(device: pc.GraphicsDevice, sourceTexture: pc.Texture, settings: PostProcessSettings) {
    super(device);
    this.name = 'PostProcessPass';
    this.sourceTexture = sourceTexture;
    this.settings = settings;

    this.shader = pc.ShaderUtils.createShader(device, {
      uniqueName: 'ZombieWavesPostProcess',
      attributes: { aPosition: pc.SEMANTIC_POSITION },
      vertexChunk: 'quadVS',
      fragmentGLSL: FRAGMENT_GLSL,
      fragmentWGSL: FRAGMENT_WGSL,
    });

    const scope = device.scope;
    this.sourceTextureId = scope.resolve('sourceTexture');
    this.fisheyeId = scope.resolve('uFisheye');
    this.chromaticId = scope.resolve('uChromatic');
    this.grainId = scope.resolve('uGrain');
    this.vignetteId = scope.resolve('uVignette');
    this.timeId = scope.resolve('uTime');

    // Dibuja directamente en el back buffer.
    this.init(null);
  }

  /** Tiempo en segundos, usado para animar el grano. */
  setTime(seconds: number): void {
    this.time = seconds;
  }

  override execute(): void {
    this.sourceTextureId.setValue(this.sourceTexture);
    this.fisheyeId.setValue(this.settings.fisheye);
    this.chromaticId.setValue(this.settings.chromaticAberration);
    this.grainId.setValue(this.settings.grain);
    this.vignetteId.setValue(this.settings.vignette);
    this.timeId.setValue(this.time);
    super.execute();
  }
}
