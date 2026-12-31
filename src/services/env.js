/** 只有在自己的電腦上（localhost 或直接開檔案）才允許進入示範模式。 */
export function isLocalHost(hostname) {
  return (
    hostname === "" ||
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]" ||
    hostname.endsWith(".localhost")
  );
}
