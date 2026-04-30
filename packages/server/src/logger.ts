import pino from 'pino';

const isDev = process.env.NODE_ENV !== 'production';

const logger = pino({
	name: 'ai-playdate',
	...(isDev && {
		transport: {
			target: 'pino-pretty',
		},
	}),
});

export default logger;
