export async function boundedText(request, limit) {
  if (Number(request.headers.get('content-length')) > limit) return null;
  if (!request.body) return '';
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let length = 0;
  let result = '';
  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) return result + decoder.decode();
      length += value.byteLength;
      if (length > limit) {
        await reader.cancel();
        return null;
      }
      result += decoder.decode(value, {stream:true});
    }
  } finally {
    reader.releaseLock();
  }
}
