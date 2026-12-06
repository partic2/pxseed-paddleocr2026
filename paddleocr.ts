//Browser side OCR based on Paddle.js(PaddleOCR PP-OCRv2, WebGL backend).
//The library(prebuilt/, opencv wasm is inlined in it) and the models(assets/models/)
//are vendored, so no CDN request is needed at runtime.

import {PaddleOcrService, parseRecognitionDictionary} from './prebuilt/paddleocr';
import { requirejs } from 'partic2/jsutils1/base';
import { defaultHttpClient, getResourceManager } from 'partic2/jsutils1/webutils';


const __name__ = requirejs.getLocalRequireModule(require);
let resourceManager = getResourceManager(require);

interface ImageInput {
  width: number;
  height: number;
  data: Uint8Array;
}

/**
 * 将 HTMLImageElement 转为 PaddleOCR 的 ImageInput
 * @param img HTMLImageElement（需确保已加载完成，naturalWidth/naturalHeight 有效）
 * @param channelOrder 输出通道顺序，默认 'rgb'
 * @returns ImageInput
 */
async function imageElementToImageInput(
  img: HTMLImageElement,
  channelOrder: 'rgb' | 'bgr' = 'rgb'
): Promise<ImageInput> {
  // 确保图片已加载
  if (!img.complete || img.naturalWidth === 0) {
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('图片加载失败'));
    });
  }

  const width = img.naturalWidth;
  const height = img.naturalHeight;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('无法获取 canvas 2d context');
  }

  ctx.drawImage(img, 0, 0, width, height);

  // RGBA, 每像素4字节
  const imageData = ctx.getImageData(0, 0, width, height);
  const rgba = imageData.data;

  // 转成 RGB 3通道 Uint8Array
  const data = new Uint8Array(width * height * 3);

  if (channelOrder === 'rgb') {
    for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) {
      data[j] = rgba[i];       // R
      data[j + 1] = rgba[i + 1]; // G
      data[j + 2] = rgba[i + 2]; // B
    }
  } else {
    for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) {
      data[j] = rgba[i + 2];     // B
      data[j + 1] = rgba[i + 1]; // G
      data[j + 2] = rgba[i];     // R
    }
  }

  return { width, height, data };
}

let initPromise: Promise<void> | null = null;

let ocrService: PaddleOcrService | null = null;

//Load the detection and recognition model. Repeated calls share the same promise.
async function init(): Promise<void> {
    let ort=await import('./assets/ort/ort.wasm' as any);
    ort.env.wasm.wasmPaths=resourceManager.getUrl('./assets/ort/ort-wasm-simd-threaded.wasm');
    ocrService=await PaddleOcrService.createInstance({
        ort,
        detection:{
            modelBuffer:await (await defaultHttpClient.fetch(resourceManager.getUrl('./assets/models/pp-ocr5/det.onnx'))).arrayBuffer()
        },
        recognition:{
            modelBuffer:await (await defaultHttpClient.fetch(resourceManager.getUrl('./assets/models/pp-ocr5/rec.onnx'))).arrayBuffer(),
            charactersDictionary:parseRecognitionDictionary(await (await defaultHttpClient.fetch(resourceManager.getUrl('./assets/models/pp-ocr5/ppocrv5_dict.txt'))).text()),
            useSpaceChar:true
        }
    })
}

//One-shot recognition. Models are initialized on first call.
export async function recognize(img: HTMLImageElement): Promise<any> {
    if(initPromise==null){
        initPromise=init();
    }
    await initPromise;
    return ocrService?.recognize(await imageElementToImageInput(img));
}
