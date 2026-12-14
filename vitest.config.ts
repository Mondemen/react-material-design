import babel from "@rolldown/plugin-babel";
import react, {reactCompilerPreset} from "@vitejs/plugin-react";
import {defineConfig} from "vitest/config";

export default defineConfig({
	plugins: [
		react(),
		babel({presets: [reactCompilerPreset({})]})
	],
	resolve: {
		tsconfigPaths: true
	},
	test: {
		environment: "jsdom",
		api: {
			host: "0.0.0.0",
			port: 5120
		},
		coverage:
		{
			provider: "v8"
		},
		server:
		{

			deps:
			{
				inline: ["@material/material-color-utilities"]
			}
		}
	}
});
