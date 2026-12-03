// Shared by the tower panel (client) and the residences list (server).
export const unitHref = (building: string, u: { type: string; code: string }) => `/b/${building}/residence/${u.type}?unit=${u.code}`;
