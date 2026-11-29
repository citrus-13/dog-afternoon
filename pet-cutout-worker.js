/* Inference runs off the UI thread. Only model assets are fetched. */
self.onmessage = async ({data: rgba}) => {
  try {
    importScripts('./vendor/pet-cutout/ort.wasm.min.js');
    ort.env.wasm.wasmPaths = new URL('./vendor/pet-cutout/', self.location.href).href;
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.simd = true;
    const session = await ort.InferenceSession.create('./vendor/pet-cutout/u2netp.onnx', {executionProviders:['wasm']});
    const size = 320 * 320, tensor = new Float32Array(3 * size);
    const mean = [.485,.456,.406], std = [.229,.224,.225];
    let peak = 1;
    for (let i=0; i<rgba.length; i+=4) peak = Math.max(peak, rgba[i], rgba[i+1], rgba[i+2]);
    for (let ch=0; ch<3; ch++) {
      for (let i=0; i<size; i++) tensor[ch*size+i] = (rgba[i*4+ch]/peak-mean[ch])/std[ch];
    }
    const result = await session.run({[session.inputNames[0]]:new ort.Tensor('float32',tensor,[1,3,320,320])}, [session.outputNames[0]]);
    const values = result[session.outputNames[0]].data, mask = new Uint8ClampedArray(size);
    let min=Infinity, max=-Infinity;
    for (const v of values) { min=Math.min(min,v); max=Math.max(max,v); }
    if (max-min < .02) throw Error('empty foreground');
    for (let i=0; i<size; i++) mask[i]=255*Math.max(0,Math.min(1,((values[i]-min)/(max-min)-.045)/.91));
    self.postMessage({mask},[mask.buffer]);
  } catch { self.postMessage({error:true}); }
};
