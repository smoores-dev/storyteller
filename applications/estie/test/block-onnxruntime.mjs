export async function resolve(specifier, context, nextResolve) {
  if (
    specifier === "onnxruntime-node" ||
    specifier.startsWith("onnxruntime-node/")
  ) {
    throw new Error(`Unexpected onnxruntime-node import: ${specifier}`)
  }
  return nextResolve(specifier, context)
}
