run:
	deno run --allow-net --allow-read=. main.ts --port 8080

deploy:
	deployctl deploy --prod
