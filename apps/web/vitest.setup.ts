import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
	cleanup();
});

// Server-side suites (proxy) opt into the node environment, where there is no window.
if (typeof window !== "undefined") {
	// jsdom lacks the browser APIs Mantine reads (media queries, element resize, scroll).
	window.matchMedia = (query: string) =>
		({
			matches: false,
			media: query,
			onchange: null,
			addListener: () => {},
			removeListener: () => {},
			addEventListener: () => {},
			removeEventListener: () => {},
			dispatchEvent: () => false,
		}) as MediaQueryList;

	window.ResizeObserver = class {
		observe() {}
		unobserve() {}
		disconnect() {}
	};

	Element.prototype.scrollIntoView = () => {};
}
