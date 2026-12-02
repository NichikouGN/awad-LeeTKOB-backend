import { Elysia } from "elysia";
import { mapApiError } from "../../libs/errors/problem-details";
import type { JwtPlugins } from "../../plugins/jwt.plugin";
import { rbac } from "../../plugins/role.plugin";
import type { PublishService } from "./publish.service";

export const createPublishModule = (deps: {
  publishService: PublishService;
  jwtAuth: JwtPlugins["jwtAuth"];
}) => {
  const handlePublish = async ({
    jwtPayload,
    params,
    request,
  }: {
    jwtPayload: { userId: string; role: "TA" | "STU" | "ADMIN" };
    params: { labId: string };
    request: Request;
  }) => {
    const rawBody = await request.text();
    return deps.publishService.publish(
      {
        labId: params.labId,
        userId: jwtPayload.userId,
        role: jwtPayload.role,
      },
      rawBody,
    );
  };

  return new Elysia()
    .use(deps.jwtAuth)
    .use(rbac)
    .onError(({ error, set }) => mapApiError(error, set))
    .post(
      "/labs/:labId/publish",
      {
        jwtAuth: "access",
        rbac: ["TA"],
        parse: "none",
      },
      handlePublish,
    )
    .post(
      "/api/v1/labs/:labId/publish",
      {
        jwtAuth: "access",
        rbac: ["TA"],
        parse: "none",
      },
      handlePublish,
    )
    .get(
      "/labs/:labId/grade",
      {
        jwtAuth: "access",
        rbac: ["STU"],
      },
      ({ jwtPayload, params }) =>
        deps.publishService.getStudentGrade({
          labId: params.labId,
          userId: jwtPayload.userId,
          role: jwtPayload.role,
        }),
    );
};
