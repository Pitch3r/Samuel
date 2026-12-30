import net, { type AddressInfo } from "node:net";

/** A mail server that knows one password. It notes every sign-in, keeps the messages it is given, and can refuse in other words. */
export async function pretendMailServer(password: string, refusal = "535 5.7.8 Authentication failed") {
  const signIns: string[] = [];
  const messages: string[] = [];
  const server = net.createServer((socket) => {
    let message: string | null = null;
    socket.on("error", () => {});
    socket.write("220 pretend\r\n");
    socket.on("data", (chunk) => {
      if (message !== null) {
        message += chunk.toString();
        if (!message.endsWith("\r\n.\r\n")) return;
        messages.push(message);
        message = null;
        socket.write("250 queued\r\n");
        return;
      }
      const line = chunk.toString().trim();
      if (/^EHLO/i.test(line)) socket.write("250-pretend\r\n250 AUTH PLAIN\r\n");
      else if (/^AUTH PLAIN /i.test(line)) {
        const given = Buffer.from(line.slice(11), "base64").toString().split("\0")[2] ?? "";
        signIns.push(given);
        socket.write(given === password ? "235 welcome\r\n" : `${refusal}\r\n`);
      } else if (/^DATA/i.test(line)) {
        message = "";
        socket.write("354 go ahead\r\n");
      } else if (/^QUIT/i.test(line)) socket.end("221 bye\r\n");
      else socket.write("250 ok\r\n");
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    signIns,
    messages,
    settings: { SMTP_HOST: "127.0.0.1", SMTP_PORT: String(port), SMTP_SECURE: "false", SMTP_USER: "info@example.com" },
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}
