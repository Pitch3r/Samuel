// Loaded before the site starts, to run it the way Hostinger does: the app gets a private socket, whatever port it asks for.
import http from "node:http";

const listen = http.Server.prototype.listen;
http.Server.prototype.listen = function (...args) {
  return listen.call(this, process.env.PRIVATE_SOCKET, ...args.filter((arg) => typeof arg === "function"));
};
