export const studioBrand = {name:'Studio55',subtitle:'Marketing AI Platform'};

export function publishedOrigin(config,requestURL) {
  return config.STUDIO_PRIMARY_ORIGIN ? new URL(config.STUDIO_PRIMARY_ORIGIN).origin : new URL(requestURL).origin;
}
