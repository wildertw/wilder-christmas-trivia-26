CREATE TABLE "ballot_options" (
	"id" text PRIMARY KEY,
	"round_id" uuid NOT NULL,
	"text" text NOT NULL,
	"is_truth" boolean DEFAULT false NOT NULL,
	"author_ids" jsonb DEFAULT '[]' NOT NULL,
	"position" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bank_questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"room_id" uuid NOT NULL,
	"category" text NOT NULL,
	"prompt" text NOT NULL,
	"answer" text NOT NULL,
	"source_note" text DEFAULT '' NOT NULL,
	"verified" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "players" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"room_id" uuid NOT NULL,
	"name" text NOT NULL,
	"name_key" text NOT NULL,
	"token_hash" text NOT NULL,
	"is_bot" boolean DEFAULT false NOT NULL,
	"score" integer DEFAULT 0 NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "players_room_name_uq" UNIQUE("room_id","name_key")
);
--> statement-breakpoint
CREATE TABLE "rooms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"code" text NOT NULL UNIQUE,
	"host_token_hash" text NOT NULL,
	"status" text DEFAULT 'lobby' NOT NULL,
	"bluff_seconds" integer DEFAULT 60 NOT NULL,
	"vote_seconds" integer DEFAULT 30 NOT NULL,
	"total_rounds" integer DEFAULT 15 NOT NULL,
	"current_round" integer DEFAULT 0 NOT NULL,
	"demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rounds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"room_id" uuid NOT NULL,
	"round_number" integer NOT NULL,
	"question_id" uuid,
	"category" text NOT NULL,
	"prompt" text NOT NULL,
	"answer" text NOT NULL,
	"source_note" text DEFAULT '' NOT NULL,
	"multiplier" integer DEFAULT 1 NOT NULL,
	"phase" text DEFAULT 'bluff' NOT NULL,
	"phase_ends_at" timestamp with time zone,
	"paused_remaining_ms" integer,
	"scored_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rounds_room_number_uq" UNIQUE("room_id","round_number")
);
--> statement-breakpoint
CREATE TABLE "score_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"room_id" uuid NOT NULL,
	"round_id" uuid NOT NULL,
	"player_id" uuid NOT NULL,
	"reason" text NOT NULL,
	"points" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "score_events_round_player_reason_uq" UNIQUE("round_id","player_id","reason")
);
--> statement-breakpoint
CREATE TABLE "submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"round_id" uuid NOT NULL,
	"player_id" uuid NOT NULL,
	"text" text NOT NULL,
	"normalized" text NOT NULL,
	"is_correct" boolean DEFAULT false NOT NULL,
	"auto_match" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "submissions_round_player_uq" UNIQUE("round_id","player_id")
);
--> statement-breakpoint
CREATE TABLE "votes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"round_id" uuid NOT NULL,
	"player_id" uuid NOT NULL,
	"option_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "votes_round_player_uq" UNIQUE("round_id","player_id")
);
--> statement-breakpoint
CREATE INDEX "ballot_options_round_idx" ON "ballot_options" ("round_id");--> statement-breakpoint
CREATE INDEX "bank_questions_room_idx" ON "bank_questions" ("room_id");--> statement-breakpoint
CREATE INDEX "players_token_idx" ON "players" ("token_hash");--> statement-breakpoint
ALTER TABLE "ballot_options" ADD CONSTRAINT "ballot_options_round_id_rounds_id_fkey" FOREIGN KEY ("round_id") REFERENCES "rounds"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "bank_questions" ADD CONSTRAINT "bank_questions_room_id_rooms_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_room_id_rooms_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "rounds" ADD CONSTRAINT "rounds_room_id_rooms_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "rounds" ADD CONSTRAINT "rounds_question_id_bank_questions_id_fkey" FOREIGN KEY ("question_id") REFERENCES "bank_questions"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "score_events" ADD CONSTRAINT "score_events_room_id_rooms_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "score_events" ADD CONSTRAINT "score_events_round_id_rounds_id_fkey" FOREIGN KEY ("round_id") REFERENCES "rounds"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "score_events" ADD CONSTRAINT "score_events_player_id_players_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_round_id_rounds_id_fkey" FOREIGN KEY ("round_id") REFERENCES "rounds"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_player_id_players_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_round_id_rounds_id_fkey" FOREIGN KEY ("round_id") REFERENCES "rounds"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_player_id_players_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_option_id_ballot_options_id_fkey" FOREIGN KEY ("option_id") REFERENCES "ballot_options"("id") ON DELETE CASCADE;