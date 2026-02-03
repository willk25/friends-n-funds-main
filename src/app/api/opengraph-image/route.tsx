import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import { APP_NAME } from "~/lib/constants";

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const fid = searchParams.get('fid');

  return new ImageResponse(
    (
      <div tw="flex h-full w-full flex-col justify-center items-center relative bg-primary">
        <h1 tw="text-8xl text-white">{APP_NAME}</h1>
        <p tw="text-5xl mt-4 text-white opacity-80">Social circle no-loss gambling</p>
      </div>
    ),
    {
      width: 1200,
      height: 800,
    }
  );
}