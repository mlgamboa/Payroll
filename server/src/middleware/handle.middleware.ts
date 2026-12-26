import middy, { type MiddlewareObj } from "@middy/core";
import type { Request, RequestHandler, Response } from "express";

export interface ApiEvent<TBody = any, TParams = any, TQuery = any> {
  request: Request;
  response: Response;
  body: TBody;
  params: TParams;
  query: TQuery;
  userId?: number;
}

export type ApiMiddleware = MiddlewareObj<ApiEvent, void>;

export const handle = (
  controller: (event: ApiEvent) => Promise<unknown>,
  ...middlewares: ApiMiddleware[]
): RequestHandler => {
  const handler = middy<ApiEvent, void>(async (event: ApiEvent) => {
    const result = await controller(event);
    if (!event.response.headersSent) event.response.json(result ?? { ok: true });
  });
  for (const middleware of middlewares) handler.use(middleware);

  return async (request, response) => {
    await handler(
      { request, response, body: request.body, params: request.params, query: request.query },
      {} as never,
    );
  };
};
