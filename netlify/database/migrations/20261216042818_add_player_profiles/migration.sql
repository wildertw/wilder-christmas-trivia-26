ALTER TABLE "players" ADD COLUMN "profile_key" text;--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_room_profile_uq" UNIQUE("room_id","profile_key");