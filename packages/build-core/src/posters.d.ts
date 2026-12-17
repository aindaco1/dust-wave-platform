interface PosterPage {
  route(pattern: string, callback: (route: {
    request(): {url(): string};
    abort(): Promise<void>;
    fulfill(options: {path: string} | {contentType: string; body: string}): Promise<void>;
  }) => unknown): Promise<void>;
  goto(url: string): Promise<unknown>;
  setViewportSize(size: {width: number; height: number}): Promise<void>;
  evaluate<T>(callback: (data: T) => unknown, data?: T): Promise<unknown>;
  screenshot(options: {type:'jpeg'; quality:number}): Promise<Uint8Array>;
}
export function renderPosters<Job extends {width:number; height:number; data:unknown}>(options: {
  launch(): Promise<{newPage(options:{deviceScaleFactor:1; serviceWorkers:'block'}):Promise<PosterPage>; close():Promise<void>}>;
  html: string;
  assets: ReadonlyMap<string,string>;
  jobs: Iterable<Job>;
  compose(data:Job['data']): unknown;
  layout?(): unknown;
  write(job:Job, bytes:Uint8Array): unknown;
  quality:number;
}):Promise<void>;
