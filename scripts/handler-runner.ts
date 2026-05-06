import path from "node:path";

const projectPath = process.argv[2];
const processorFile = process.argv[3];
const handlerName = process.argv[4];
const eventJson = process.argv[5];
const RESULT_START_MARKER = "__HANDLER_RESULT_START__";
const RESULT_END_MARKER = "__HANDLER_RESULT_END__";

if (!projectPath || !processorFile || !handlerName || !eventJson) {
  console.error("Usage: tsx handler-runner.ts <projectPath> <processorFile> <handlerName> <eventJson>");
  process.exit(1);
}

async function run() {
  const absoluteProcessorPath = path.resolve(projectPath, processorFile);
  const event = JSON.parse(eventJson);

  console.log(`--- EXECUTION START ---`);
  console.log(`Project: ${projectPath}`);
  console.log(`Processor: ${processorFile}`);
  console.log(`Handler: ${handlerName}`);
  console.log(`Event: ${eventJson}`);
  console.log(`-----------------------`);

  try {
    // Dynamically import the processor module
    // We use a file URL for the import to work with absolute paths on Windows/Unix
    const moduleUrl = `file://${absoluteProcessorPath}`;
    const module = await import(moduleUrl);
    
    const handler = module[handlerName];
    if (typeof handler !== "function") {
      throw new Error(`Handler "${handlerName}" not found in ${absoluteProcessorPath}`);
    }

    const result = await handler(event);
    const serializedResult = JSON.stringify(result === undefined ? null : result);
    console.log(`${RESULT_START_MARKER}${serializedResult}${RESULT_END_MARKER}`);
    console.log(`-----------------------`);
    console.log(`--- EXECUTION SUCCESS ---`);
  } catch (error) {
    console.error(`-----------------------`);
    console.error(`--- EXECUTION FAILED ---`);
    console.error(error);
    process.exit(1);
  }
}

run();
