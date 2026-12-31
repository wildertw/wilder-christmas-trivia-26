ALTER TABLE "players" ADD COLUMN "color" integer;--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_room_color_uq" UNIQUE("room_id","color");