import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { BedDouble, Building2, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { ListingImageUpload, uploadListingPhotos, type ImageFileItem } from "@/components/listing-image-upload";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { uploadOwnershipProof } from "@/lib/ownership-proof";

export const Route = createFileRoute("/list-a-space")({
  head: () => ({
    meta: [
      { title: "List a Lodge, Bedspace or Takeover — LodgeMate" },
      {
        name: "description",
        content:
          "Post a lodge, bedspace or tenancy takeover near MOUAU or ABSU and get seen by students searching right now.",
      },
      { property: "og:title", content: "List a Lodge, Bedspace or Takeover — LodgeMate" },
      {
        property: "og:description",
        content: "Landlords, agents and students: post your space to verified student demand.",
      },
    ],
  }),
  component: ListASpace,
});

const kinds = [
  { icon: Building2, value: "Full lodge", label: "Room(s) in a lodge", hint: "Self-con, apartment or hostel units" },
  { icon: BedDouble, value: "Bedspace", label: "Bedspace", hint: "A space in a shared room" },
  { icon: Users, value: "Takeover", label: "Takeover", hint: "Transfer months left on your tenancy" },
];

function ListASpace() {
  const { user, isHost, isAdmin, profile, providerType, refresh } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user?.id) void refresh();
  }, [user?.id]);

  const [kind, setKind] = useState("Full lodge");
  const [title, setTitle] = useState("");
  const [school, setSchool] = useState("MOUAU");
  const [area, setArea] = useState("");
  const [price, setPrice] = useState("");
  const [availableRooms, setAvailableRooms] = useState("1");
  const [ownershipProofFile, setOwnershipProofFile] = useState<File | null>(null);
  const [period, setPeriod] = useState("per year");
  const [amenities, setAmenities] = useState("");
  const [description, setDescription] = useState("");
  const [images, setImages] = useState<ImageFileItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user) {
      toast.info("Please sign in or register to publish a listing", {
        description: "Your listing details will be preserved.",
      });
      navigate({ to: "/auth" });
      return;
    }

    if (!isHost && kind === "Full lodge") {
      toast.error("Landlord or Agent account required", {
        description: "Full lodges can only be listed by registered landlords or agents. Switch your account or post a bedspace/takeover.",
      });
      return;
    }

    if (isHost && !isAdmin && !profile?.verified) {
      toast.info("Provider verification required", {
        description: "Complete the verification application before listing a lodge.",
      });
      navigate({ to: "/verify-provider" });
      return;
    }

    if (!isSupabaseConfigured()) {
      toast.success("Draft space registered (demo mode)", {
        description: "A campus representative will contact you for on-site verification.",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const amenitiesList = amenities
        .split(",")
        .map((a) => a.trim())
        .filter(Boolean);

      // Upload primary listing photo if provided
      let image_url: string | null = null;
      if (images.length > 0) {
        const { primaryUrl, error: uploadErr } = await uploadListingPhotos(images, user.id);
        if (uploadErr) {
          toast.warning("Photo upload failed", {
            description: `Your listing will be saved without a photo. Reason: ${uploadErr}`,
          });
        } else {
          image_url = primaryUrl;
        }
      }

      let ownership_proof_path: string | null = null;
      if (providerType === "landlord") {
        if (!ownershipProofFile) throw new Error("Upload proof of ownership for this lodge before submitting.");
        ownership_proof_path = await uploadOwnershipProof(ownershipProofFile, user.id);
      }

      const { error } = await supabase.from("listings").insert({
        owner_id: user.id,
        title: title.trim(),
        kind,
        school,
        area: area.trim(),
        price: Number(price) || 0,
        available_rooms: Math.max(1, Number(availableRooms) || 1),
        ownership_proof_path,
        period: period.trim(),
        amenities: amenitiesList,
        description: description.trim(),
        status: "pending",
        verified: false,
        ...(image_url ? { image_url } : {}),
      });

      if (error) throw error;

      toast.success("Space submitted for verification!", {
        description: "Our campus rep will review your submission before it goes live.",
      });

      if (isHost) {
        navigate({ to: "/host" });
      } else {
        navigate({ to: "/dashboard" });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to list space");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isHost) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <SiteHeader />
        <main className="mx-auto flex w-full max-w-3xl flex-1 items-center px-5 py-16">
          <div className="w-full rounded-2xl border border-border bg-card p-8 shadow-card">
            <h1 className="text-2xl font-bold">{providerType === "agent" ? "Manage your property listings" : "Manage your lodge profiles"}</h1>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {providerType === "agent" ? "Submit each available space with its own location and photos. You can list properties from different areas without creating lodge profiles." : "Add each lodge once with its property photos and proof. Create a new room opening under that lodge whenever space becomes available."}
            </p>
            <Button asChild className="mt-5"><Link to="/host">Open Host panel</Link></Button>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">
        <section className="border-b border-border bg-warm">
          <div className="mx-auto max-w-6xl px-5 py-14">
            <h1 className="text-3xl font-bold md:text-4xl">List a space</h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
              Takes about three minutes. A campus rep reaches out to verify before your listing gets
              a badge.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-5 py-12">
          <form className="space-y-8" onSubmit={handleSubmit}>
            {isHost && !isAdmin && !profile?.verified && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
                <p className="font-semibold text-amber-900 dark:text-amber-200">Verify your provider account before listing.</p>
                <p className="mt-1 text-sm text-muted-foreground">Landlords and agents submit ID, selfie, property proof, and a ₦3,500 payment for manual review.</p>
                <Button asChild size="sm" className="mt-3"><Link to="/verify-provider">Start verification</Link></Button>
              </div>
            )}
            <div>
              <Label className="text-sm font-semibold">What are you listing?</Label>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {kinds.map((k) => (
                  <button
                    key={k.value}
                    type="button"
                    onClick={() => setKind(k.value)}
                    className={`rounded-2xl border p-4 text-left transition-colors ${
                      kind === k.label
                        ? "border-primary bg-accent"
                        : "border-border bg-card hover:bg-accent/50"
                    }`}
                  >
                    <k.icon className="h-5 w-5 text-primary" />
                    <p className="mt-3 text-sm font-semibold">{k.label}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{k.hint}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label htmlFor="title">Listing title</Label>
                <Input
                  id="title"
                  className="mt-2"
                  placeholder="e.g. PalmView Self-Con, Ishiagu Gate"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div>
                <Label htmlFor="school">Nearest school</Label>
                <select
                  id="school"
                  value={school}
                  onChange={(e) => setSchool(e.target.value)}
                  className="mt-2 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  required
                >
                  <option value="MOUAU">MOUAU (Umudike)</option>
                  <option value="ABSU">ABSU (Uturu)</option>
                </select>
              </div>

              <div>
                <Label htmlFor="area">Area / landmark</Label>
                <Input
                  id="area"
                  className="mt-2"
                  placeholder="Ishiagu, Umudike, Uturu…"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  required
                />
              </div>

              <div>
                <Label htmlFor="price">Price (₦)</Label>
                <Input
                  id="price"
                  type="number"
                  className="mt-2"
                  placeholder="280000"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="availableRooms">Rooms available in this lodge</Label>
                <Input id="availableRooms" type="number" min={1} step={1} className="mt-2" value={availableRooms} onChange={(e) => setAvailableRooms(e.target.value)} required />
              </div>

              <div>
                <Label htmlFor="period">Period</Label>
                <Input
                  id="period"
                  className="mt-2"
                  placeholder="per year / per session"
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                  required
                />
              </div>

              <div className="sm:col-span-2">
                <Label htmlFor="amenities">Amenities (comma-separated)</Label>
                <Input
                  id="amenities"
                  className="mt-2"
                  placeholder="Prepaid meter, Borehole, Fenced, Tiled…"
                  value={amenities}
                  onChange={(e) => setAmenities(e.target.value)}
                />
              </div>

              <div className="sm:col-span-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  className="mt-2 min-h-32"
                  placeholder="Describe the room, the compound, water and power situation, and who it suits."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                />
              </div>
            </div>

            {isHost && providerType === "landlord" && (
              <div>
                <Label htmlFor="ownership-proof">Proof of ownership for this lodge</Label>
                <Input id="ownership-proof" className="mt-2" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required onChange={(event) => setOwnershipProofFile(event.target.files?.[0] ?? null)} />
                <p className="mt-1 text-xs text-muted-foreground">Submit proof separately for each lodge you list. Only LodgeMate reviewers can view this file (max 10 MB).</p>
              </div>
            )}

            {/* Photo upload */}
            <div>
              <Label className="mb-2 block text-sm font-semibold">Photos (optional)</Label>
              <ListingImageUpload images={images} onChange={setImages} maxFiles={5} />
              <p className="mt-1.5 text-xs text-muted-foreground">
                Add up to 5 photos. The first becomes the cover photo. JPG, PNG or WebP · max 5MB each.
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-muted/60 p-5 text-sm text-muted-foreground">
              By posting you agree to host physical inspections and to never request payments,
              agent fees or deposits before a student has stood inside the space.
            </div>

            <Button type="submit" size="lg" disabled={isSubmitting || (isHost && !isAdmin && !profile?.verified)}>
              {isSubmitting ? "Submitting space..." : "Submit for verification"}
            </Button>
          </form>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
