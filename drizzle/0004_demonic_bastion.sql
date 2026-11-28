DROP INDEX `orders_stripe_payment_intent_id_idx` ON `orders`;--> statement-breakpoint
ALTER TABLE `orders` ADD CONSTRAINT `orders_stripe_payment_intent_id_uq` UNIQUE(`stripe_payment_intent_id`);