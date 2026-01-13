import { NextRequest, NextResponse } from "next/server";
import {
  getAllowedHosts,
  addHost,
  updateHost,
  deleteHost,
  discoverHostsFromImportedVehicles,
} from "@/lib/services/image-host-service";

export async function GET(request: NextRequest) {
  try {
    const hosts = await getAllowedHosts();
    return NextResponse.json({ success: true, hosts });
  } catch (error: any) {
    console.error("Error fetching allowed hosts:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action } = body;

    if (action === "discover") {
      const { limit = 500 } = body;
      const result = await discoverHostsFromImportedVehicles({ limit });
      return NextResponse.json({
        success: true,
        discovered: Array.from(result.discovered),
        total: result.total,
      });
    }

    const { hostname, source, notes, isActive, dealerId, feedConfigId } = body;
    
    if (!hostname) {
      return NextResponse.json(
        { success: false, error: "Hostname is required" },
        { status: 400 }
      );
    }

    await addHost({
      hostname,
      source: source || "manual",
      notes,
      isActive: isActive ?? true,
      dealerId,
      feedConfigId,
    });

    return NextResponse.json({ success: true, hostname });
  } catch (error: any) {
    console.error("Error adding allowed host:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, ...updates } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, error: "Host ID is required" },
        { status: 400 }
      );
    }

    await updateHost(id, updates);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Error updating allowed host:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { success: false, error: "Host ID is required" },
        { status: 400 }
      );
    }

    await deleteHost(id);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Error deleting allowed host:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
