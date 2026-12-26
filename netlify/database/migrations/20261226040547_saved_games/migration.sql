CREATE TABLE "saved_games" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"room_id" uuid NOT NULL,
	"record" jsonb NOT NULL,
	"saved_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "saved_games_room_idx" ON "saved_games" ("room_id");--> statement-breakpoint
ALTER TABLE "saved_games" ADD CONSTRAINT "saved_games_room_id_rooms_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE CASCADE;