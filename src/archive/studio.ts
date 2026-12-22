export async function request(action: string, input?: unknown) {
	const key = sessionStorage.getItem("hall-key") || "";
	const response = await fetch("/__hall", {
		method: "POST",
		headers: { "x-hall-key": key, "Content-Type": "application/json" },
		body: JSON.stringify({ action, input }),
	});
	if (!response.headers.get("content-type")?.includes("application/json"))
		throw new Error("pnpm studio 실행 후 터미널의 Hall Studio 주소를 여세요.");
	const result = await response.json();
	if (!response.ok) throw new Error(result.error);
	return result;
}
