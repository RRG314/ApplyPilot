declare module "mammoth/mammoth.browser" {
  const mammoth: {
    extractRawText(input: { arrayBuffer: ArrayBuffer }): Promise<{ value: string; messages: unknown[] }>;
  };
  export default mammoth;
}

declare module "pdfjs-dist/legacy/build/pdf.mjs" {
  export function getDocument(options: {
    data: Uint8Array;
    disableWorker?: boolean;
    isEvalSupported?: boolean;
    useWorkerFetch?: boolean;
  }): {
    promise: Promise<{
      numPages: number;
      getPage(pageNumber: number): Promise<{
        getTextContent(): Promise<{ items: Array<{ str?: string; transform?: number[] }> }>;
      }>;
    }>;
  };
}
