import { program } from "commander";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

type ValueUnit = "PERCENT" | "DIPS";

interface Element
{
	name: string;
	displayName: string;
	state?: string;
	orderInParentTokenSet?: number;
	orderInParentDisplayGroup?: number;
	orderInDisplayGroup?: number;
	deprecationMessage?: string;
}

interface Token extends Element
{
	displayGroup?: string;
	tokenName: string;
	tokenValueType: string;
}

interface TokenValue extends Element
{
	tokenName?: string;
	opacity?: number;
	length?: {
		value?: number;
		unit?: ValueUnit;
	}
}

type TokenSet = Element;

interface DisplayGroup extends Element
{
	parentGroup?: string;
}

interface Component extends Element
{
	tokenSets: string[];
}

interface TokenDefinition
{
	system: {
		components: Component[];
		tokenSets: TokenSet[];
		displayGroups: DisplayGroup[];
		tokens: Token[];
		values: TokenValue[];
	}
}

interface Group
{
	tokenSet: string;
	group: DisplayGroup;
	children: string[];
	root: boolean;
}

type Groups = Map<string, Group>;

export function saveComponentToken(name: string, value: string): string
{return (`@include theme.saveComponentToken(${componentName(name)}, ${systemName(value)});`)}

export function saveComponentTypescaleToken(name: string, value: string): string
{return (`@include theme.saveComponentTypescaleTokens(${componentName(name)}, ${typescaleName(value)});`)}

export function saveComponentTypescaleFontToken(name: string, value: string): string
{return (`@include theme.saveComponentTypescaleTokens(${componentName(name).replace(/-font$/, "")}, ${typescaleName(value).replace(/-font$/, "")});`)}

export function saveComponentSpring(name: string, value: string): string
{
	const springValue = value
		.replace(/^md\.sys\./, "")
		.replace(/\.damping$/, "")
		.replace(/^motion\.spring\./, "motion.spring.expressive.")
		.replace(/\./g, "-");

	return (`@include theme.saveComponentSpringTokens(${componentName(name).replace(/-damping$/, "")}, ${springValue});`);
}

export function saveComponentValue(name: string, value: number, unit: ValueUnit): string
{
	switch (unit.toUpperCase())
	{
		case "PERCENT":
			return `@include theme.saveComponentValue(${componentName(name)}, ${value}%);`;
		case "DIPS":
			return `@include theme.saveComponentValue(${componentName(name)}, ${value}px);`;
		default:
			throw new Error(`Unknown unit ${unit}`);
	}
}

export function resolveTokenValue(token: Token, values: TokenValue[])
{
	const exact = values.find(value => value.name === token.name);
	const prefix = `${token.name}/values/`;
	const candidates = values.filter(value => value.name.startsWith(prefix));
	const activeCandidates = candidates.filter(value => value.state === "ACTIVE");
	const usableCandidates = (activeCandidates.length ? activeCandidates : candidates).filter(value => value.tokenName !== undefined || value.opacity !== undefined || value.length !== undefined);
	const priorityCandidates = usableCandidates.filter(value => value.tokenName?.startsWith("md.sys"));

	if (exact)
		return (exact);
	return (priorityCandidates.at(0) ?? usableCandidates.at(0) ?? activeCandidates.at(0) ?? candidates.at(0));
}

function componentName(name: string): string
{return (name.replace(/^md\.comp\./, "").replace(/\./g, "-"))}

function systemName(name: string): string
{return (name.replace(/^md\.sys\./, "").replace(/\./g, "-"))}

function typescaleName(name: string): string
{return (name.replace(/^md\.sys\.typescale\./, "").replace(/\./g, "-"))}

const displayGroupSort = (a: DisplayGroup, b: DisplayGroup) => (a.orderInParentTokenSet ?? 0) - (b.orderInParentTokenSet ?? 0);
const parentDisplayGroupSort = (a: DisplayGroup, b: DisplayGroup) => (a.orderInParentDisplayGroup ?? 0) - (b.orderInParentDisplayGroup ?? 0);
const tokenSort = (a: Token, b: Token) => (a.orderInDisplayGroup ?? 0) - (b.orderInDisplayGroup ?? 0);
const tokenSetSort = (a: TokenSet, b: TokenSet) => a.displayName.localeCompare(b.displayName, undefined, {sensitivity: "base"});

function isObject(value: unknown): value is Record<string, unknown>
{return (typeof value === "object" && value !== null)}

function validateDefinition(value: unknown): asserts value is TokenDefinition
{
	if (!isObject(value) || !isObject(value.system))
		throw new Error("Invalid token definition: missing system");

	for (const key of ["components", "tokenSets", "displayGroups", "tokens", "values"])
		if (!Array.isArray(value.system[key]))
			throw new Error(`Invalid token definition: system.${key} must be an array`);
	for (const collection of ["components", "tokenSets", "displayGroups"] as const)
		for (const element of value.system[collection] as unknown[])
			if (!isObject(element) || typeof element.name !== "string" || typeof element.displayName !== "string")
				throw new Error(`Invalid token definition: ${collection} element is missing name or displayName`);
	for (const token of value.system.tokens as unknown[])
		if (!isObject(token) || typeof token.name !== "string" || typeof token.tokenName !== "string")
			throw new Error("Invalid token definition: token is missing name or tokenName");
	for (const tokenValue of value.system.values as unknown[])
		if (!isObject(tokenValue) || typeof tokenValue.name !== "string")
			throw new Error("Invalid token definition: value is missing name");
}

async function loadDefinition(source: string): Promise<unknown>
{
	let text: string;
	let response: Response;

	if (/^https?:\/\//i.test(source))
	{
		response = await fetch(source);
		if (!response.ok)
			throw new Error(`Unable to load token definition: HTTP ${response.status} ${response.statusText}`);
		text = await response.text();
	}
	else
		text = await readFile(/^file:\/\//i.test(source) ? fileURLToPath(source) : source, "utf8");
	try
	{return (JSON.parse(text))}
	catch (error)
	{throw new Error(`Invalid JSON token definition: ${error instanceof Error ? error.message : String(error)}`)}
}

async function fetchText(url: string): Promise<string>
{
	const response = await fetch(url);

	if (!response.ok)
		throw new Error(`Unable to load "${url}": HTTP ${response.status} ${response.statusText}`);
	return (response.text());
}

function findTokenTableResource(content: unknown): string
{
	const resources: string[] = [];

	if (!isObject(content) || !Array.isArray(content.sections))
		throw new Error("Invalid Material page data: sections are missing");
	for (const section of content.sections)
	{
		if (!isObject(section) || !Array.isArray(section.contentBlocks))
			continue;
		for (const block of section.contentBlocks)
		{
			if (!isObject(block) || !Array.isArray(block.contentChunks))
				continue;
			for (const chunk of block.contentChunks)
				if (isObject(chunk) && chunk.libraryModuleType === "TOKEN_TABLE" && typeof chunk.resourceName === "string")
					resources.push(chunk.resourceName);
		}
	}
	if (resources.length === 0)
		throw new Error("No token table was found on this Material page");
	if (resources.length > 1)
		throw new Error(`Found ${resources.length} token tables on this page; provide a direct TOKEN_TABLE JSON URL`);

	return resources[0];
}

export async function resolveTokenTableUrl(pageUrl: string): Promise<string>
{
	const page = new URL(pageUrl);
	let html: string;
	let mainScript: string | undefined;
	let scriptUrl: URL;
	let script: string;
	let version: string | undefined;
	let pagePath: string;
	let pageSlug: string;
	let escapedSlug: string;
	let contentId: string | undefined;
	let contentUrl: URL;
	let pageContent: unknown;
	let resourceName: string;
	let componentId: string | undefined;

	if (page.protocol !== "https:" || page.hostname !== "m3.material.io")
		throw new Error("Automatic page lookup is only supported for HTTPS pages on m3.material.io");
	html = await fetchText(page.href);
	mainScript = html.match(/<script\b[^>]*\bsrc=["']([^"']*\/static\/angular\/main\.[^"']+\.js)["']/i)?.[1];
	if (!mainScript)
		throw new Error("Unable to find the Material page application script");
	scriptUrl = new URL(mainScript, page);
	if (scriptUrl.origin !== page.origin)
		throw new Error("Material application script points to an unexpected origin");
	script = await fetchText(scriptUrl.href);
	version = script.match(/carbonVersion:"([^"]+)"/)?.[1];
	if (!version)
		throw new Error("Unable to determine the Material data version");
	pagePath = page.pathname.replace(/^\/|\/$/g, "");
	pageSlug = /\/(?:specs|overview|guidelines|accessibility)$/.test(page.pathname) ? pagePath.slice(0, pagePath.lastIndexOf("/")) : pagePath;
	escapedSlug = pageSlug.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	contentId = script.match(new RegExp(`"slug":"${escapedSlug}","exportedCarbonFileId":"([^"]+)"`))?.[1];
	if (!contentId)
		throw new Error(`Unable to find Material page metadata for "${pageSlug}"`);
	contentUrl = new URL(`/_dsm/content/m3/${version}/${contentId}`, page.origin);
	try
	{pageContent = JSON.parse(await fetchText(contentUrl.href))}
	catch (error)
	{throw new Error(`Unable to read Material page metadata: ${error instanceof Error ? error.message : String(error)}`)}
	resourceName = findTokenTableResource(pageContent);
	componentId = resourceName.match(/(?:^|\/)components\/([^/]+)$/)?.[1];
	if (!componentId)
		throw new Error(`Invalid token table resource name "${resourceName}"`);
	return (new URL(`/_dsm/data/dsdb-m3/${version}/TOKEN_TABLE.${componentId}.json`, page.origin).href);
}

async function resolveSource(source: string): Promise<string>
{
	const url = new URL(source);

	if (!/^https?:\/\//i.test(source) || url.pathname.toLowerCase().endsWith(".json"))
		return (source);
	if (url.hostname === "m3.material.io")
		return (resolveTokenTableUrl(source));
	throw new Error("Expected a token-table JSON URL, a local JSON file, or an m3.material.io page URL");
}

export async function parseFile(source: string, extractTokenSets: string[] = [])
{
	const definition = await loadDefinition(await resolveSource(source));
	validateDefinition(definition);
	const {components, tokenSets: allTokenSets, displayGroups: allDisplayGroups, tokens, values} = definition.system;
	const tokenSets = allTokenSets.filter(tokenSet => !tokenSet.displayName.toLowerCase().includes("deprecated")).sort(tokenSetSort);
	const displayGroups = allDisplayGroups.filter(displayGroup => !displayGroup.displayName.toLowerCase().includes("deprecated")).sort(displayGroupSort);
	const result: string[] = [];
	const resultSet = new Set<string>();
	let extractedNames: Set<string>;

	function append(line: string)
	{
		if (line && !resultSet.has(line))
		{
			resultSet.add(line);
			result.push(line);
		}
	}

	function appendComment(comment: string)
	{
		if (comment)
			result.push(comment);
	}

	function generateTokens(componentTokens: Token[], tokenSetName: string, level = 0)
	{
		let value: TokenValue | undefined;
		let tokenValue: string | undefined;
		let unit: string | undefined;

		for (const token of componentTokens)
		{
			if (!token.name.startsWith(tokenSetName) || token.deprecationMessage)
				continue;
			value = resolveTokenValue(token, values);
			if (!value)
				throw new Error(`Unknown value for token "${token.name}"`);
			if (["COLOR", "ELEVATION", "SHAPE"].includes(token.tokenValueType) && value.tokenName)
				tokenValue = saveComponentToken(token.tokenName, value.tokenName);
			else if (token.tokenValueType === "DURATION" && token.tokenName.endsWith("damping") && value.tokenName)
				tokenValue = saveComponentSpring(token.tokenName, value.tokenName);
			else if (token.tokenValueType === "TYPOGRAPHY" && value.tokenName)
				tokenValue = saveComponentTypescaleToken(token.tokenName, value.tokenName);
			else if (token.tokenValueType === "FONT_NAMES" && value.tokenName)
				tokenValue = saveComponentTypescaleFontToken(token.tokenName, value.tokenName);
			else if (token.tokenValueType === "OPACITY")
			{
				if (typeof value.opacity === "number")
					tokenValue = saveComponentValue(token.tokenName, value.opacity * 100, "PERCENT");
				else if (value.tokenName)
					tokenValue = saveComponentToken(token.tokenName, value.tokenName);
			}
			else if (token.tokenValueType === "LENGTH")
			{
				if (value.length)
				{
					unit = value.length.unit?.toUpperCase();
					if (unit === "PERCENT" || unit === "DIPS")
						tokenValue = saveComponentValue(token.tokenName, value.length.value ?? 0, unit);
				}
				else if (value.tokenName)
					tokenValue = saveComponentToken(token.tokenName, value.tokenName);
			}

			if (tokenValue)
				append(`${"\t".repeat(level)}${tokenValue}`);
		}
	}

	function loadGroup(groups: Groups, names: string[], tokenSetName: string, level = 0)
	{
		const orderedNames = names.map(name => groups.get(name)?.group).filter((group): group is DisplayGroup => Boolean(group)).sort(parentDisplayGroupSort);
		let group: Group | undefined;
		let tokenList: Token[];

		for (const groupElement of orderedNames)
		{
			group = groups.get(groupElement.name);
			if (!group)
				throw new Error(`Unknown display group "${groupElement.name}"`);
			tokenList = tokens.filter(token => token.displayGroup === group?.group.name && !token.deprecationMessage).sort(tokenSort);
			if (!tokenList.length && !group.children.length)
				continue;
			appendComment(`${"\t".repeat(level)}/* ${group.group.displayName} */`);
			generateTokens(tokenList, tokenSetName, level + 1);
			loadGroup(groups, group.children, tokenSetName, level + 1);
		}
	}

	for (const component of components)
	{
		const groups: Groups = new Map();
		const componentTokenSets = tokenSets.filter(tokenSet => component.tokenSets.includes(tokenSet.name));
		let parent: Group | undefined;
		let rootNames: string[];

		if (!componentTokenSets.length)
			continue;
		append(":root");
		append("{");
		for (const tokenSet of componentTokenSets)
		{
			append(`\t/* ${tokenSet.displayName} */`);
			for (const group of displayGroups.filter(displayGroup => displayGroup.name.startsWith(tokenSet.name)))
				groups.set(group.name, {tokenSet: tokenSet.name, group, children: [], root: !group.parentGroup});
			for (const group of displayGroups.filter(displayGroup => displayGroup.name.startsWith(tokenSet.name) && displayGroup.parentGroup))
			{
				if (!group.parentGroup)
					continue;
				parent = groups.get(group.parentGroup);
				if (!parent)
					throw new Error(`Unknown parent display group "${group.parentGroup}"`);
				parent.children.push(group.name);
			}
			generateTokens(tokens.filter(token => !token.displayGroup), tokenSet.name, 2);
			rootNames = Array.from(groups.entries()).filter(([, group]) => group.root && group.tokenSet === tokenSet.name).map(([, group]) => group.group).sort(displayGroupSort).map(group => group.name);
			loadGroup(groups, rootNames, tokenSet.name, 2);
		}
		append("}");
	}

	extractedNames = new Set(extractTokenSets);
	for (const tokenSet of tokenSets.filter(tokenSet => extractedNames.has(tokenSet.displayName)))
		generateTokens(tokens.filter(token => !token.displayGroup), tokenSet.name, 1);
	return result.join("\n");
}

async function run(): Promise<void>
{
	let options: {tokens: string[]; output?: string};
	let source: string;
	let output: string;

	program
		.name("extract-tokens")
		.argument("<source-url>", "Material page URL, token-table JSON URL, or local JSON file")
		.option("-t, --tokens <strings...>", "Token sets to extract", [])
		.option("-o, --output <file>", "Write the generated SCSS to a file");
	program.parse(process.argv);
	options = program.opts<{tokens: string[]; output?: string}>();
	source = program.args[0];
	if (!source)
		program.help({error: true});
	output = await parseFile(source, options.tokens);
	if (options.output)
	{
		await mkdir(path.dirname(options.output), {recursive: true});
		await writeFile(options.output, `${output}\n`, "utf8");
	}
	else
		process.stdout.write(`${output}\n`);
}

const isMainModule = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isMainModule)
{
	run().catch(error =>
	{
		console.error(error instanceof Error ? error.message : String(error));
		process.exitCode = 1;
	});
}
