// Entry point untuk cPanel Setup Node.js App (CloudLinux Passenger).
// Passenger memanggil file startup ini dan memberikan port lewat process.env.PORT.
// Untuk development lokal tetap gunakan `npm run dev`.
const { createServer } = require("node:http");
const next = require("next");

const dev = process.env.NODE_ENV !== "production";
const port = Number(process.env.PORT) || 3000;
const hostname = process.env.HOSTNAME || "127.0.0.1";

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
    createServer(async (req, res) => {
        try {
            await handle(req, res);
        } catch (err) {
            console.error("SERVER ERROR:", err);
            res.statusCode = 500;
            res.end("Internal Server Error");
        }
    }).listen(port, () => {
        console.log(`> SIO Karir siap di http://${hostname}:${port}`);
    });
});
