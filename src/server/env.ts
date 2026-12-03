import "server-only";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name} (see .env.example)`);
  return value;
}

export const env = {
  get region() {
    return process.env.AWS_REGION ?? "us-east-2";
  },
  get table() {
    return required("DYNAMODB_TABLE");
  },
  get identityPoolId() {
    return required("COGNITO_IDENTITY_POOL_ID");
  },
  get userPoolId() {
    return required("COGNITO_USER_POOL_ID");
  },
};
