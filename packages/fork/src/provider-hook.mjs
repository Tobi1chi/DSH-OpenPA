// Pi-AI 1.7.0 only exposes onPayload before WS continuation, and the DSH
// adapter doesn't forward it. Observe the full body & the actual send together.
// This preload runs only in the debug DSH child. Never edit node_modules.
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";

const ws =
	'socket.send(JSON.stringify({ type: "response.create", ...requestBody }));';
const sse =
	"response = await (options?.fetch ?? globalThis.fetch)(resolveCodexUrl(model.baseUrl), {";
const tap = new URL("./prefix.ts", import.meta.url).href;
registerHooks({
	load(url, context, next) {
		const result = next(url, context);
		if (
			!url.endsWith("/@earendil-works/pi-ai/dist/api/openai-codex-responses.js")
		)
			return result;
		try {
			const pkg = JSON.parse(
				readFileSync(new URL("../../package.json", url), "utf8"),
			);
			const src = Buffer.from(result.source).toString();
			if (
				pkg.version === "1.7.0" &&
				src.split(ws).length === 2 &&
				src.split(sse).length === 2
			) {
				const source =
					"import { providerSend as paProviderSend } from " +
					JSON.stringify(tap) +
					";\n" +
					src
						.replace(
							ws,
							'const paFrame = JSON.stringify({ type: "response.create", ...requestBody });\nsocket.send(paFrame);\npaProviderSend(cacheSessionId,fullBody,requestBody,headers,"ws",reused,paFrame);',
						)
						.replace(
							sse,
							'paProviderSend(cacheSessionId,body,body,sseHeaders,"sse");\n$&',
						);
				return { ...result, source };
			}
		} catch {
			// Unknown loader layout. Leave upstream behavior unchanged.
		}
		process.emitWarning(
			"OpenPA provider.prefix unavailable for this Pi-AI build",
		);
		return result;
	},
});
