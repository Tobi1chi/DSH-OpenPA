// TigerVNC on pa-browser uses RFB 3.8 with None security on its loopback listener.
// A viewer may negotiate encodings and ask for framebuffer updates. Input, clipboard,
// sharing changes and unknown extensions never reach the upstream server.
export function viewOnlyRfb(send: (frame: Buffer) => void): (data: Buffer) => boolean {
  let phase = 0
  let buffer = Buffer.alloc(0)
  return data => {
    buffer = Buffer.concat([buffer, data])
    while (buffer.length) {
      let length: number
      if (phase === 0) {
        length = 12
        if (buffer.length < length) break
        if (buffer.subarray(0, length).toString() !== 'RFB 003.008\n') return false
        phase++
      } else if (phase < 3) {
        if (buffer[0] !== 1) return false
        length = 1
        phase++
      } else {
        switch (buffer[0]) {
          case 0: length = 20; break // SetPixelFormat
          case 2: // SetEncodings
            if (buffer.length < 4) return true
            length = 4 + 4 * buffer.readUInt16BE(2)
            break
          case 3: case 150: length = 10; break // FramebufferUpdateRequest, EnableContinuousUpdates
          case 248: // ClientFence
            if (buffer.length < 9) return true
            length = 9 + buffer.readUInt8(8)
            break
          case 6: { // ClientCutText: noVNC announces extended clipboard caps on connect; swallow it
            if (buffer.length < 8) return true
            const skip = 8 + Math.abs(buffer.readInt32BE(4))
            if (buffer.length < skip) return true
            buffer = buffer.subarray(skip)
            continue
          }
          default: return false
        }
        if (buffer.length < length) break
      }
      send(buffer.subarray(0, length))
      buffer = buffer.subarray(length)
    }
    return true
  }
}
