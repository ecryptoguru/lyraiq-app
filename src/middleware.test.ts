import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "./middleware";

describe("middleware", () => {
  it("allows public paths without auth", () => {
    const req = new NextRequest(new URL("http://localhost:3000/sign-in"));
    const res = middleware(req);
    expect(res.status).toBe(200); // NextResponse.next()
  });

  it("allows root path without auth", () => {
    const req = new NextRequest(new URL("http://localhost:3000/"));
    const res = middleware(req);
    expect(res.status).toBe(200);
  });

  it("blocks protected routes without auth cookie", () => {
    const req = new NextRequest(new URL("http://localhost:3000/dashboard"));
    const res = middleware(req);
    expect(res.status).toBe(307); // Redirect to /sign-in
  });

  it("allows protected routes with auth cookie", () => {
    const req = new NextRequest(new URL("http://localhost:3000/dashboard"));
    req.cookies.set("__convexAuth", "valid-token");
    const res = middleware(req);
    expect(res.status).toBe(200);
  });

  it("blocks static assets from auth check", () => {
    const req = new NextRequest(new URL("http://localhost:3000/favicon.ico"));
    const res = middleware(req);
    expect(res.status).toBe(200);
  });
});
