#!/usr/bin/env bash
# Creates the dev data-layer resources in us-east-2:
#   - DynamoDB table `swimmingly-dev` (PK/SK, on-demand)
#   - Cognito Identity Pool linked to the existing user pool + app client
#   - IAM role assumed by signed-in users, limited to items whose PK is USER#<their Cognito sub>
#   - Principal-tag mapping: Cognito `sub` claim -> session tag `userId` (used by the policy)
# Prints the env vars to add to .env.local.
set -euo pipefail
cd "$(dirname "$0")"

REGION=us-east-2
USER_POOL_ID=us-east-2_ly6IDM8RZ
APP_CLIENT_ID=7vgjh4dv7dn9qq2v443s4eh303
TABLE=swimmingly-dev
ROLE=swimmingly-dev-user-data
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
PROVIDER="cognito-idp.$REGION.amazonaws.com/$USER_POOL_ID"

echo "› DynamoDB table $TABLE"
if ! aws dynamodb describe-table --region $REGION --table-name $TABLE >/dev/null 2>&1; then
  aws dynamodb create-table --region $REGION --table-name $TABLE \
    --attribute-definitions AttributeName=PK,AttributeType=S AttributeName=SK,AttributeType=S \
    --key-schema AttributeName=PK,KeyType=HASH AttributeName=SK,KeyType=RANGE \
    --billing-mode PAY_PER_REQUEST \
    --tags Key=project,Value=swimmingly Key=env,Value=dev >/dev/null
  aws dynamodb wait table-exists --region $REGION --table-name $TABLE
fi

echo "› Identity pool"
IDENTITY_POOL_ID=$(aws cognito-identity list-identity-pools --region $REGION --max-results 60 \
  --query "IdentityPools[?IdentityPoolName=='swimmingly_dev'].IdentityPoolId | [0]" --output text)
if [[ "$IDENTITY_POOL_ID" == "None" ]]; then
  IDENTITY_POOL_ID=$(aws cognito-identity create-identity-pool --region $REGION \
    --identity-pool-name swimmingly_dev --no-allow-unauthenticated-identities \
    --cognito-identity-providers ProviderName=$PROVIDER,ClientId=$APP_CLIENT_ID,ServerSideTokenCheck=true \
    --identity-pool-tags project=swimmingly,env=dev \
    --query IdentityPoolId --output text)
fi

echo "› IAM role $ROLE"
TRUST=$(sed "s|__IDENTITY_POOL_ID__|$IDENTITY_POOL_ID|" policies/user-data-trust.json)
ACCESS=$(sed -e "s|__REGION__|$REGION|g" -e "s|__ACCOUNT__|$ACCOUNT|g" -e "s|__TABLE__|$TABLE|g" policies/user-data-access.json)
if aws iam get-role --role-name $ROLE >/dev/null 2>&1; then
  aws iam update-assume-role-policy --role-name $ROLE --policy-document "$TRUST"
else
  aws iam create-role --role-name $ROLE --assume-role-policy-document "$TRUST" \
    --description "Swimmingly dev: signed-in users, own DynamoDB partition only" \
    --tags Key=project,Value=swimmingly Key=env,Value=dev >/dev/null
fi
aws iam put-role-policy --role-name $ROLE --policy-name own-partition --policy-document "$ACCESS"
ROLE_ARN=$(aws iam get-role --role-name $ROLE --query Role.Arn --output text)

echo "› Wiring role + principal tags"
aws cognito-identity set-identity-pool-roles --region $REGION \
  --identity-pool-id "$IDENTITY_POOL_ID" --roles authenticated=$ROLE_ARN
aws cognito-identity set-principal-tag-attribute-map --region $REGION \
  --identity-pool-id "$IDENTITY_POOL_ID" --identity-provider-name $PROVIDER \
  --no-use-defaults --principal-tags userId=sub >/dev/null

echo
echo "Add to .env.local:"
echo "AWS_REGION=$REGION"
echo "DYNAMODB_TABLE=$TABLE"
echo "COGNITO_IDENTITY_POOL_ID=$IDENTITY_POOL_ID"
echo "COGNITO_USER_POOL_ID=$USER_POOL_ID"
