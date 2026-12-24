import { visibility } from "./fog";
import shader from "./terrain.wgsl?raw";
import type { Basin, Point } from "./model";
export interface Camera {
  x: number;
  y: number;
  k: number;
  angle: number;
  tilt: number;
}
export type View = { cam: Camera; w: number; h: number; scale: number };
export type Terrain = { basin: Basin; grid: Float32Array };
export function project(
  { cam, scale, w, h }: View,
  x: number,
  y: number,
  z: number,
): Point {
  const c = Math.cos(cam.angle),
    s = Math.sin(cam.angle),
    dx = x - cam.x,
    dy = y - cam.y;
  return [
    w / 2 + (dx * c + dy * s) * scale,
    h / 2 +
      ((dy * c - dx * s) * Math.cos(cam.tilt) -
        Math.max(0, z) * 0.012 * Math.sin(cam.tilt)) *
        scale,
  ];
}
export function elevation({ basin, grid }: Terrain, [x, y]: Point) {
  const col = Math.round(x),
    row = Math.round(y);
  return grid[(row * basin.width + col) * 4 + 2] ?? 0;
}
export function flat(canvas: HTMLCanvasElement, { basin, grid }: Terrain) {
  const ctx = canvas.getContext("2d")!;
  const mask = new Float32Array(grid.length / 4);
  const image = ctx.createImageData(basin.width, basin.height);
  for (let i = 0; i < grid.length; i += 4) {
    const shade = grid[i + 3] - 0.54;
    const rgb =
      grid[i + 2] <= 0
        ? [167, 207, 228]
        : [226 + shade * 54, 228 + shade * 48, 223 + shade * 43];
    const v = visibility(grid[i], grid[i + 1], basin.width, basin.height);
    mask[i / 4] = v;
    const mist = (1 - v) * 0.68;
    for (let channel = 0; channel < 3; channel++) {
      const value = rgb[channel];
      image.data[i + channel] = value + (255 - value) * mist;
    }
    image.data[i + 3] = 255 * v;
  }
  canvas.width = basin.width;
  canvas.height = basin.height;
  ctx.putImageData(image, 0, 0);
  return mask;
}
function indices(width: number, height: number) {
  const buffer = new Uint32Array((width - 1) * (height - 1) * 6);
  let i = 0;
  for (let y = 0; y < height - 1; y++)
    for (let x = 0; x < width - 1; x++) {
      const n = y * width + x;
      buffer.set([n, n + 1, n + width, n + 1, n + width + 1, n + width], i);
      i += 6;
    }
  return buffer;
}
function pipeline(device: GPUDevice, format: GPUTextureFormat) {
  const module = device.createShaderModule({ code: shader });
  return device.createRenderPipelineAsync({
    layout: "auto",
    vertex: {
      module,
      entryPoint: "vertex",
      buffers: [
        {
          arrayStride: 16,
          attributes: [{ shaderLocation: 0, offset: 0, format: "float32x4" }],
        },
        {
          arrayStride: 4,
          attributes: [{ shaderLocation: 1, offset: 0, format: "float32" }],
        },
      ],
    },
    fragment: { module, entryPoint: "fragment", targets: [{ format }] },
    depthStencil: {
      format: "depth24plus",
      depthWriteEnabled: true,
      depthCompare: "less",
    },
  });
}
export async function createGpu(
  canvas: HTMLCanvasElement,
  { basin, grid }: Terrain,
  mask: Float32Array<ArrayBuffer>,
  lost: () => void,
) {
  const adapter = await navigator.gpu?.requestAdapter();
  if (!adapter) throw Error("WebGPU");
  const device = await adapter.requestDevice();
  const ctx = canvas.getContext("webgpu")!;
  const format = navigator.gpu.getPreferredCanvasFormat();
  ctx.configure({ device, format, alphaMode: "premultiplied" });
  const pipe = await pipeline(device, format);
  const uniform = device.createBuffer({
    size: 32,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const group = device.createBindGroup({
    layout: pipe.getBindGroupLayout(0),
    entries: [{ binding: 0, resource: { buffer: uniform } }],
  });
  const verts = device.createBuffer({
    size: grid.byteLength,
    usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
  });
  const fog = device.createBuffer({
    size: mask.byteLength,
    usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(fog, 0, mask);
  const order = indices(basin.width, basin.height);
  const faces = device.createBuffer({
    size: order.byteLength,
    usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(verts, 0, new Float32Array(grid));
  device.queue.writeBuffer(faces, 0, order);
  device.lost.then((info) => {
    if (info.reason !== "destroyed") lost();
  });
  let depth: GPUTexture | undefined;
  function draw({ cam, w, h, scale }: View) {
    if (
      !depth ||
      depth.width !== canvas.width ||
      depth.height !== canvas.height
    ) {
      depth?.destroy();
      depth = device.createTexture({
        size: [canvas.width, canvas.height],
        format: "depth24plus",
        usage: GPUTextureUsage.RENDER_ATTACHMENT,
      });
    }
    device.queue.writeBuffer(
      uniform,
      0,
      new Float32Array([
        cam.x,
        cam.y,
        (2 * scale) / w,
        (-2 * scale) / h,
        Math.cos(cam.angle),
        Math.sin(cam.angle),
        Math.cos(cam.tilt),
        Math.sin(cam.tilt),
      ]),
    );
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view: ctx.getCurrentTexture().createView(),
          loadOp: "clear",
          storeOp: "store",
          clearValue: [0, 0, 0, 0],
        },
      ],
      depthStencilAttachment: {
        view: depth.createView(),
        depthLoadOp: "clear",
        depthClearValue: 1,
        depthStoreOp: "discard",
      },
    });
    pass.setPipeline(pipe);
    pass.setBindGroup(0, group);
    pass.setVertexBuffer(0, verts);
    pass.setVertexBuffer(1, fog);
    pass.setIndexBuffer(faces, "uint32");
    pass.drawIndexed(order.length);
    pass.end();
    device.queue.submit([encoder.finish()]);
  }
  return { draw, dispose: () => device.destroy() };
}
