CREATE TABLE `badges` (
	`id` varchar(22) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`course_slug` varchar(100) NOT NULL,
	`attempt_id` varchar(36) NOT NULL,
	`display_name` varchar(255) NOT NULL,
	`issued_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`revoked_at` datetime(3),
	`revoked_reason` varchar(500),
	CONSTRAINT `badges_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `enrollments` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`course_slug` varchar(100) NOT NULL,
	`order_id` varchar(36) NOT NULL,
	`status` varchar(16) NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `enrollments_id` PRIMARY KEY(`id`),
	CONSTRAINT `enrollments_user_course_uq` UNIQUE(`user_id`,`course_slug`)
);
--> statement-breakpoint
CREATE TABLE `exam_attempts` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`course_slug` varchar(100) NOT NULL,
	`drawn` json NOT NULL,
	`answers` json,
	`score_pct` int,
	`passed` boolean,
	`started_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`submitted_at` datetime(3),
	CONSTRAINT `exam_attempts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `lesson_progress` (
	`user_id` varchar(36) NOT NULL,
	`course_slug` varchar(100) NOT NULL,
	`lesson_slug` varchar(100) NOT NULL,
	`completed_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `lesson_progress_user_id_course_slug_lesson_slug_pk` PRIMARY KEY(`user_id`,`course_slug`,`lesson_slug`)
);
--> statement-breakpoint
CREATE TABLE `orders` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`course_slug` varchar(100) NOT NULL,
	`kind` varchar(16) NOT NULL,
	`stripe_session_id` varchar(255),
	`stripe_payment_intent_id` varchar(255),
	`amount_cents` int NOT NULL,
	`currency` varchar(3) NOT NULL,
	`receipt_url` varchar(1024),
	`status` varchar(16) NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `orders_id` PRIMARY KEY(`id`),
	CONSTRAINT `orders_stripe_session_id_uq` UNIQUE(`stripe_session_id`)
);
--> statement-breakpoint
CREATE TABLE `stripe_events` (
	`id` varchar(255) NOT NULL,
	`processed_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `stripe_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `badges_user_id_idx` ON `badges` (`user_id`);--> statement-breakpoint
CREATE INDEX `exam_attempts_user_course_idx` ON `exam_attempts` (`user_id`,`course_slug`);--> statement-breakpoint
CREATE INDEX `orders_user_id_idx` ON `orders` (`user_id`);