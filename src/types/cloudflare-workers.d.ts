declare module "cloudflare:workers" {
  export interface D1MetaLike {
    readonly changes?: number;
  }

  export interface D1ResultLike<T = Record<string, unknown>> {
    readonly results: readonly T[];
    readonly success: boolean;
    readonly meta?: D1MetaLike;
  }

  export interface D1PreparedStatementLike {
    bind(...values: readonly (string | number | null)[]): D1PreparedStatementLike;
    first<T = Record<string, unknown>>(): Promise<T | null>;
    run(): Promise<D1ResultLike>;
    all<T = Record<string, unknown>>(): Promise<D1ResultLike<T>>;
  }

  export interface D1DatabaseLike {
    prepare(query: string): D1PreparedStatementLike;
    batch<T = Record<string, unknown>>(
      statements: readonly D1PreparedStatementLike[]
    ): Promise<readonly D1ResultLike<T>[]>;
  }

  export const env: {
    readonly DB?: D1DatabaseLike;
  };
}
