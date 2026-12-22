import cf from '@openaddresses/cloudfriend';

export default {
    Parameters: {
        EnableExecute: {
            Description: 'Allow SSH into docker container - should only be enabled for limited debugging',
            Type: 'String',
            AllowedValues: ['true', 'false'],
            Default: 'false'
        },
        AuthentikAdminUserEmail: {
            Description: 'E-Mail address for the Authentik akadmin user',
            Type: 'String'
        },
        AuthentikLogLevel: {
            Description: 'Log level for Authentik server and worker containers',
            Type: 'String',
            AllowedValues: ['debug', 'info', 'warning', 'error'],
            Default: 'info'
        },
        AuthentikConfigFile: {
            Description: 'Use authentik-config.env config file in S3 bucket',
            Type: 'String',
            AllowedValues: ['true', 'false'],
            Default: 'false'
        },
        LoginTitle: {
            Description: 'Heading of the login page: ie "COTAK Login"',
            Type: 'String',
            Default: 'Log in'
        },
        LoginBackground: {
            Description: 'URL of the login page background image - blank leaves the current background unchanged',
            Type: 'String',
            Default: ''
        },
        LoginRecoveryURL: {
            Description: 'Page that the "Forgot password" link of the login page opens - blank adds no link',
            Type: 'String',
            Default: ''
        },
        LoginPasswordChangeURL: {
            Description: 'Page that "Change password" in the user settings opens instead of the Authentik form - blank keeps the form',
            Type: 'String',
            Default: ''
        },
        TAKServerSubdomain: {
            Description: 'Subdomain of the TAK Server that signs in through OIDC: ie "ops" of ops.example.com',
            Type: 'String',
            Default: 'ops'
        },
        CloudTAKSubdomain: {
            Description: 'Subdomain of the CloudTAK that signs in through OIDC: ie "map" of map.example.com',
            Type: 'String',
            Default: 'map'
        },
        COTAKWebsiteURL: {
            Description: 'URL of the COTAK website that signs in through OIDC, without a trailing slash: ie "https://cotak.gov" - blank creates no website client and no brand',
            Type: 'String',
            Default: ''
        },
        ServerAutoScalingMaxCapacity: {
            Description: 'Maximum desired count for the Authentik server ECS service',
            Type: 'Number',
            Default: 6,
            MinValue: 1
        }
    },
    Resources: {
        ALBDNS: {
            Type: 'AWS::Route53::RecordSet',
            Properties: {
                HostedZoneId: cf.importValue(cf.join(['tak-vpc-', cf.ref('Environment'), '-hosted-zone-id'])),
                Type : 'A',
                Name: cf.join(['auth.', cf.importValue(cf.join(['tak-vpc-', cf.ref('Environment'), '-hosted-zone-name']))]),
                Comment: cf.join(' ', [cf.stackName, 'DNS Entry']),
                AliasTarget: {
                    DNSName: cf.getAtt('ALB', 'DNSName'),
                    EvaluateTargetHealth: true,
                    HostedZoneId: cf.getAtt('ALB', 'CanonicalHostedZoneID')
                }
            }
        },
        Logs: {
            Type: 'AWS::Logs::LogGroup',
            Properties: {
                LogGroupName: cf.stackName,
                RetentionInDays: 7
            }
        },
        AuthentikSecretKey: {
            Type: 'AWS::SecretsManager::Secret',
            Properties: {
                Description: cf.join([cf.stackName, ' Authentik Secret Key']),
                GenerateSecretString: {
                    ExcludeCharacters: '"@/\\',
                    PasswordLength: 64
                },
                Name: cf.join([cf.stackName, '/authentik-secret-key']),
                KmsKeyId: cf.ref('KMS')
            }
        },
        AuthentikAdminUserPassword: {
            Type: 'AWS::SecretsManager::Secret',
            Properties: {
                Description: cf.join([cf.stackName, ' Authentik Admin User Password']),
                GenerateSecretString: {
                    SecretStringTemplate: '{"username": "akadmin"}',
                    GenerateStringKey: 'password',
                    ExcludePunctuation: true,
                    PasswordLength: 32
                },
                Name: cf.join([cf.stackName, '/authentik-admin-user-password']),
                KmsKeyId: cf.ref('KMS')
            }
        },
        AuthentikAdminUserToken: {
            Type: 'AWS::SecretsManager::Secret',
            Properties: {
                Description: cf.join([cf.stackName, ' Authentik Admin User Token']),
                GenerateSecretString: {
                    ExcludeCharacters: '"@/\\',
                    PasswordLength: 32
                },
                Name: cf.join([cf.stackName, '/authentik-admin-token']),
                KmsKeyId: cf.ref('KMS')
            }
        },
        AuthentikLDAPToken: {
            Type: 'AWS::SecretsManager::Secret',
            Properties: {
                Description: cf.join([cf.stackName, ' Authentik LDAP Outpost Token']),
                'SecretString': 'replace-me',
                Name: cf.join([cf.stackName, '/authentik-ldap-token']),
                KmsKeyId: cf.ref('KMS')
            }
        },
        LDAPSVCSecret: {
            Type: 'AWS::SecretsManager::Secret',
            Properties: {
                Description: cf.join([cf.stackName, ' LDAP Service Account Password']),
                GenerateSecretString: {
                    SecretStringTemplate: '{"username": "ldapsvcaccount"}',
                    GenerateStringKey: 'password',
                    ExcludePunctuation: true,
                    PasswordLength: 32
                },
                Name: cf.join([cf.stackName, '/svc']),
                KmsKeyId: cf.ref('KMS')
            }
        },
        TAKOIDCSecret: {
            Type: 'AWS::SecretsManager::Secret',
            Properties: {
                Description: cf.join([cf.stackName, ' TAK Server OIDC Client']),
                GenerateSecretString: {
                    SecretStringTemplate: '{"clientId": "tak-server"}',
                    GenerateStringKey: 'clientSecret',
                    ExcludePunctuation: true,
                    PasswordLength: 64
                },
                Name: cf.join([cf.stackName, '/tak-oidc']),
                KmsKeyId: cf.ref('KMS')
            }
        },
        CloudTAKOIDCSecret: {
            Type: 'AWS::SecretsManager::Secret',
            Properties: {
                Description: cf.join([cf.stackName, ' CloudTAK OIDC Client']),
                GenerateSecretString: {
                    SecretStringTemplate: '{"clientId": "cloudtak"}',
                    GenerateStringKey: 'clientSecret',
                    ExcludePunctuation: true,
                    PasswordLength: 64
                },
                Name: cf.join([cf.stackName, '/cloudtak-oidc']),
                KmsKeyId: cf.ref('KMS')
            }
        },
        COTAKOIDCSecret: {
            Type: 'AWS::SecretsManager::Secret',
            Properties: {
                Description: cf.join([cf.stackName, ' COTAK Website OIDC Client']),
                GenerateSecretString: {
                    SecretStringTemplate: '{"clientId": "cotak"}',
                    GenerateStringKey: 'clientSecret',
                    ExcludePunctuation: true,
                    PasswordLength: 64
                },
                Name: cf.join([cf.stackName, '/cotak-oidc']),
                KmsKeyId: cf.ref('KMS')
            }
        },
        ALB: {
            Type: 'AWS::ElasticLoadBalancingV2::LoadBalancer',
            Properties: {
                Name: cf.stackName,
                Type: 'application',
                Scheme: 'internet-facing',
                SecurityGroups: [cf.ref('ALBSecurityGroup')],
                LoadBalancerAttributes: [{
                    Key: 'connection_logs.s3.enabled',
                    Value: true
                },{
                    Key: 'connection_logs.s3.bucket',
                    Value: cf.importValue(cf.join(['tak-vpc-', cf.ref('Environment'), '-bucket']))
                },{
                    Key: 'connection_logs.s3.prefix',
                    Value: cf.stackName
                },{
                    Key: 'access_logs.s3.enabled',
                    Value: true
                },{
                    Key: 'access_logs.s3.bucket',
                    Value: cf.importValue(cf.join(['tak-vpc-', cf.ref('Environment'), '-bucket']))
                },{
                    Key: 'access_logs.s3.prefix',
                    Value: cf.stackName
                }],
                Subnets:  [
                    cf.importValue(cf.join(['tak-vpc-', cf.ref('Environment'), '-subnet-public-a'])),
                    cf.importValue(cf.join(['tak-vpc-', cf.ref('Environment'), '-subnet-public-b']))
                ]
            }

        },
        ALBSecurityGroup: {
            Type : 'AWS::EC2::SecurityGroup',
            Properties : {
                Tags: [{
                    Key: 'Name',
                    Value: cf.join('-', [cf.stackName, 'alb-sg'])
                }],
                GroupName: cf.join('-', [cf.stackName, 'alb-sg']),
                GroupDescription: 'Allow 80 and 443 Access to ALB',
                SecurityGroupIngress: [{
                    CidrIp: '0.0.0.0/0',
                    IpProtocol: 'tcp',
                    FromPort: 443,
                    ToPort: 443
                },{
                    CidrIp: '0.0.0.0/0',
                    IpProtocol: 'tcp',
                    FromPort: 80,
                    ToPort: 80
                }],
                VpcId: cf.importValue(cf.join(['tak-vpc-', cf.ref('Environment'), '-vpc']))
            }
        },
        HTTPListener: {
            Type: 'AWS::ElasticLoadBalancingV2::Listener',
            Properties: {
                DefaultActions: [{
                    Type: 'redirect',
                    RedirectConfig: {
                        Protocol: 'HTTPS',
                        StatusCode: 'HTTP_301'
                    }
                }],
                LoadBalancerArn: cf.ref('ALB'),
                Port: 80,
                Protocol: 'HTTP'
            }
        },
        HTTPSListener: {
            Type: 'AWS::ElasticLoadBalancingV2::Listener',
            Properties: {
                Certificates: [{
                    CertificateArn: cf.importValue(cf.join(['tak-vpc-', cf.ref('Environment'), '-acm']))
                }],
                DefaultActions: [{
                    Type: 'forward',
                    TargetGroupArn: cf.ref('TargetGroup')
                }],
                LoadBalancerArn: cf.ref('ALB'),
                Port: 443,
                Protocol: 'HTTPS',
                SslPolicy: 'ELBSecurityPolicy-TLS13-1-2-2021-06',
                ListenerAttributes: [{
                    Key: 'routing.http.response.strict_transport_security.header_value',
                    Value: 'max-age=31536000'
                },{
                    Key: 'routing.http.response.x_content_type_options.header_value',
                    Value: 'nosniff'
                }]
            }
        },
        TargetGroup: {
            Type: 'AWS::ElasticLoadBalancingV2::TargetGroup',
            DependsOn: 'ALB',
            Properties: {
                HealthCheckPath: '/-/health/live/',
                HealthCheckIntervalSeconds: 30,
                HealthCheckTimeoutSeconds: 10,
                HealthyThresholdCount: 2,
                UnhealthyThresholdCount: 5,
                Matcher: {
                    HttpCode: '200'
                },
                Port: 9000,
                Protocol: 'HTTP',
                TargetGroupAttributes: [
                    {
                        Key: 'stickiness.enabled',
                        Value: 'false'
                    }
                ],
                TargetType: 'ip',
                VpcId: cf.importValue(cf.join(['tak-vpc-', cf.ref('Environment'), '-vpc']))
            }
        },
        TaskRole: {
            Type: 'AWS::IAM::Role',
            Properties: {
                AssumeRolePolicyDocument: {
                    Version: '2012-10-17',
                    Statement: [{
                        Effect: 'Allow',
                        Principal: {
                            Service: 'ecs-tasks.amazonaws.com'
                        },
                        Action: 'sts:AssumeRole'
                    }]
                },
                Policies: [{
                    PolicyName: cf.join('-', [cf.stackName, 'api-policy']),
                    PolicyDocument: {
                        Statement: [{
                            Effect: 'Allow',
                            Action: [
                                'ssmmessages:CreateControlChannel',
                                'ssmmessages:CreateDataChannel',
                                'ssmmessages:OpenControlChannel',
                                'ssmmessages:OpenDataChannel'
                            ],
                            Resource: '*'
                        },{
                            Effect: 'Allow',
                            Action: [
                                'logs:CreateLogGroup',
                                'logs:CreateLogStream',
                                'logs:PutLogEvents',
                                'logs:DescribeLogStreams'
                            ],
                            Resource: [cf.join(['arn:', cf.partition, ':logs:*:*:*'])]
                        },{
                            Effect: 'Allow',
                            Action: [
                                'kms:Decrypt',
                                'kms:GenerateDataKey'
                            ],
                            Resource: [
                                cf.getAtt('KMS', 'Arn'),
                                cf.importValue(cf.join(['tak-authentik-config-s3-', cf.ref('Environment'), '-kms']))
                            ]
                        },{
                            Effect: 'Allow',
                            Action: [
                                'secretsmanager:DescribeSecret',
                                'secretsmanager:GetSecretValue'
                            ],
                            Resource: [
                                cf.join([cf.importValue(cf.join(['tak-authentik-config-s3-', cf.ref('Environment'), '-s3'])), '/*'])
                            ]
                        },{
                            Effect: 'Allow',
                            Action: [
                                's3:ListBucket'
                            ],
                            Resource: [
                                cf.getAtt('MediaBucket', 'Arn')
                            ]
                        },{
                            Effect: 'Allow',
                            Action: [
                                's3:GetObject',
                                's3:PutObject',
                                's3:DeleteObject',
                                's3:AbortMultipartUpload',
                                's3:ListMultipartUploadParts'
                            ],
                            Resource: [
                                cf.join([cf.getAtt('MediaBucket', 'Arn'), '/*'])
                            ]
                        }]
                    }
                }]
            }
        },
        ExecRole: {
            Type: 'AWS::IAM::Role',
            Properties: {
                AssumeRolePolicyDocument: {
                    Version: '2012-10-17',
                    Statement: [{
                        Effect: 'Allow',
                        Principal: {
                            Service: 'ecs-tasks.amazonaws.com'
                        },
                        Action: 'sts:AssumeRole'
                    }]
                },
                Policies: [{
                    PolicyName: cf.join([cf.stackName, '-api-logging']),
                    PolicyDocument: {
                        Statement: [{
                            Effect: 'Allow',
                            Action: [
                                'logs:CreateLogGroup',
                                'logs:CreateLogStream',
                                'logs:PutLogEvents',
                                'logs:DescribeLogStreams'
                            ],
                            Resource: [cf.join(['arn:', cf.partition, ':logs:*:*:*'])]
                        },{
                            Effect: 'Allow',
                            Action: [
                                'kms:Decrypt',
                                'kms:GenerateDataKey'
                            ],
                            Resource: [
                                cf.getAtt('KMS', 'Arn'),
                                cf.importValue(cf.join(['tak-authentik-config-s3-', cf.ref('Environment'), '-kms']))
                            ]
                        },{
                            Effect: 'Allow',
                            Action: [
                                'secretsmanager:DescribeSecret',
                                'secretsmanager:GetSecretValue'
                            ],
                            Resource: [
                                cf.join(['arn:', cf.partition, ':secretsmanager:', cf.region, ':', cf.accountId, ':secret:', cf.stackName, '/*'])
                            ]
                        },{
                            Effect: 'Allow',
                            Action: [
                                's3:GetObject',
                                's3:GetBucketLocation'
                            ],
                            Resource: [
                                cf.join([cf.importValue(cf.join(['tak-authentik-config-s3-', cf.ref('Environment'), '-s3'])), '/*'])
                            ]
                        }]
                    }
                }],
                ManagedPolicyArns: [
                    cf.join(['arn:', cf.partition, ':iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy'])
                ],
                Path: '/service-role/'
            }
        },
        ServerTaskDefinition: {
            Type: 'AWS::ECS::TaskDefinition',
            DependsOn: [
                'DBMasterSecret',
                'AuthentikSecretKey',
                'MediaBucket'
            ],
            Properties: {
                Family: cf.stackName,
                Cpu: 1024,
                Memory: 2048,
                NetworkMode: 'awsvpc',
                RequiresCompatibilities: ['FARGATE'],
                RuntimePlatform: {
                    CpuArchitecture: 'ARM64',
                    OperatingSystemFamily: 'LINUX'
                },
                Tags: [{
                    Key: 'Name',
                    Value: cf.join('-', [cf.stackName, 'api'])
                }],
                ExecutionRoleArn: cf.getAtt('ExecRole', 'Arn'),
                TaskRoleArn: cf.getAtt('TaskRole', 'Arn'),
                ContainerDefinitions: [{
                    Name: 'AuthentikServerContainer',
                    Command: ['server'],
                    HealthCheck: {
                        Command: [
                            'CMD',
                            'ak',
                            'healthcheck'
                        ],
                        Interval: 30,
                        Retries: 3,
                        StartPeriod: 60,
                        Timeout: 30
                    },
                    Image: cf.join([cf.accountId, '.dkr.ecr.', cf.region, '.amazonaws.com/tak-vpc-', cf.ref('Environment'), '-auth:', cf.ref('GitSha'), '-server']),
                    PortMappings: [{
                        ContainerPort: 9000
                    }],
                    Environment: [
                        { Name: 'StackName',                                    Value: cf.stackName },
                        { Name: 'AWS_DEFAULT_REGION',                           Value: cf.region },
                        { Name: 'AUTHENTIK_LOG_LEVEL',                          Value: cf.ref('AuthentikLogLevel') },
                        { Name: 'AUTHENTIK_POSTGRESQL__HOST',                   Value: cf.getAtt('DBCluster', 'Endpoint.Address') },
                        { Name: 'AUTHENTIK_POSTGRESQL__USER',                   Value: cf.sub('{{resolve:secretsmanager:${AWS::StackName}/rds/secret:SecretString:username:AWSCURRENT}}') },
                        { Name: 'AUTHENTIK_POSTGRESQL__SSLMODE',                Value: 'verify-full' },
                        { Name: 'AUTHENTIK_POSTGRESQL__SSLROOTCERT',            Value: '/etc/rds/global-bundle.pem' },
                        { Name: 'AUTHENTIK_POSTGRESQL__CONN_MAX_AGE',           Value: '300' },
                        { Name: 'AUTHENTIK_POSTGRESQL__CONN_HEALTH_CHECKS',     Value: 'true' },
                        { Name: 'AUTHENTIK_OUTPOSTS__DISABLE_EMBEDDED_OUTPOST', Value: 'true' },
                        { Name: 'AUTHENTIK_DISABLE_STARTUP_ANALYTICS',          Value: 'true' },
                        { Name: 'AUTHENTIK_WEB__BASE_URL',                      Value: cf.join(['https://auth.', cf.importValue(cf.join(['tak-vpc-', cf.ref('Environment'), '-hosted-zone-name']))]) },
                        { Name: 'AUTHENTIK_POSTGRESQL__READ_REPLICAS__0__HOST', Value: cf.getAtt('DBCluster', 'ReadEndpoint.Address') },
                        { Name: 'AUTHENTIK_POSTGRESQL__READ_REPLICAS__0__USER', Value: cf.sub('{{resolve:secretsmanager:${AWS::StackName}/rds/secret:SecretString:username:AWSCURRENT}}') },
                        { Name: 'AUTHENTIK_STORAGE__BACKEND',                  Value: 's3' },
                        { Name: 'AUTHENTIK_STORAGE__S3__REGION',               Value: cf.region },
                        { Name: 'AUTHENTIK_STORAGE__S3__BUCKET_NAME',          Value: cf.ref('MediaBucket') }
                    ],
                    Secrets: [
                        { Name: 'AUTHENTIK_POSTGRESQL__PASSWORD',   ValueFrom: cf.join([cf.ref('DBMasterSecret'), ':password::']) },
                        { Name: 'AUTHENTIK_SECRET_KEY',             ValueFrom: cf.ref('AuthentikSecretKey') }
                    ],
                    EnvironmentFiles: [
                        cf.if('S3ConfigValueSet',
                            {
                                Value: cf.join([cf.join([cf.importValue(cf.join(['tak-authentik-config-s3-', cf.ref('Environment'), '-s3'])), '/authentik-config.env'])]),
                                Type: 's3'
                            },
                            cf.ref('AWS::NoValue')
                        )
                    ],
                    LogConfiguration: {
                        LogDriver: 'awslogs',
                        Options: {
                            'awslogs-group': cf.stackName,
                            'awslogs-region': cf.region,
                            'awslogs-stream-prefix': cf.stackName,
                            'awslogs-create-group': true
                        }
                    },
                    RestartPolicy: {
                        Enabled: true
                    },
                    Essential: true
                }]
            }
        },
        WorkerTaskDefinition: {
            Type: 'AWS::ECS::TaskDefinition',
            DependsOn: [
                'DBMasterSecret',
                'AuthentikSecretKey',
                'MediaBucket'
            ],
            Properties: {
                Family: cf.stackName,
                Cpu: 1024,
                Memory: 1024 * 4,
                NetworkMode: 'awsvpc',
                RequiresCompatibilities: ['FARGATE'],
                RuntimePlatform: {
                    CpuArchitecture: 'ARM64',
                    OperatingSystemFamily: 'LINUX'
                },
                Tags: [{
                    Key: 'Name',
                    Value: cf.join('-', [cf.stackName, 'api'])
                }],
                ExecutionRoleArn: cf.getAtt('ExecRole', 'Arn'),
                TaskRoleArn: cf.getAtt('TaskRole', 'Arn'),
                ContainerDefinitions: [{
                    Name: 'AuthentikWorkerContainer',
                    Command: ['worker'],
                    HealthCheck: {
                        Command: [
                            'CMD',
                            'ak',
                            'healthcheck'
                        ],
                        Interval: 30,
                        Retries: 3,
                        StartPeriod: 60,
                        Timeout: 30
                    },
                    Image: cf.join([cf.accountId, '.dkr.ecr.', cf.region, '.amazonaws.com/tak-vpc-', cf.ref('Environment'), '-auth:', cf.ref('GitSha'), '-server']),
                    PortMappings: [{
                        ContainerPort: 9000
                    }],
                    Environment: [
                        { Name: 'StackName',                                    Value: cf.stackName },
                        { Name: 'AWS_DEFAULT_REGION',                           Value: cf.region },
                        { Name: 'AUTHENTIK_LOG_LEVEL',                          Value: cf.ref('AuthentikLogLevel') },
                        { Name: 'AUTHENTIK_POSTGRESQL__HOST',                   Value: cf.getAtt('DBCluster', 'Endpoint.Address') },
                        { Name: 'AUTHENTIK_POSTGRESQL__USER',                   Value: cf.sub('{{resolve:secretsmanager:${AWS::StackName}/rds/secret:SecretString:username:AWSCURRENT}}') },
                        { Name: 'AUTHENTIK_POSTGRESQL__SSLMODE',                Value: 'verify-full' },
                        { Name: 'AUTHENTIK_POSTGRESQL__SSLROOTCERT',            Value: '/etc/rds/global-bundle.pem' },
                        { Name: 'AUTHENTIK_POSTGRESQL__CONN_MAX_AGE',           Value: '300' },
                        { Name: 'AUTHENTIK_POSTGRESQL__CONN_HEALTH_CHECKS',     Value: 'true' },
                        { Name: 'AUTHENTIK_OUTPOSTS__DISABLE_EMBEDDED_OUTPOST', Value: 'true' },
                        { Name: 'AUTHENTIK_DISABLE_STARTUP_ANALYTICS',          Value: 'true' },
                        { Name: 'AUTHENTIK_WEB__BASE_URL',                      Value: cf.join(['https://auth.', cf.importValue(cf.join(['tak-vpc-', cf.ref('Environment'), '-hosted-zone-name']))]) },
                        { Name: 'AUTHENTIK_POSTGRESQL__READ_REPLICAS__0__HOST', Value: cf.getAtt('DBCluster', 'ReadEndpoint.Address') },
                        { Name: 'AUTHENTIK_POSTGRESQL__READ_REPLICAS__0__USER', Value: cf.sub('{{resolve:secretsmanager:${AWS::StackName}/rds/secret:SecretString:username:AWSCURRENT}}') },
                        { Name: 'AUTHENTIK_BOOTSTRAP_EMAIL',                    Value: cf.ref('AuthentikAdminUserEmail') },
                        { Name: 'TAK_LOGIN_TITLE',                              Value: cf.ref('LoginTitle') },
                        { Name: 'TAK_LOGIN_BACKGROUND',                         Value: cf.ref('LoginBackground') },
                        { Name: 'TAK_LOGIN_RECOVERY_URL',                       Value: cf.ref('LoginRecoveryURL') },
                        { Name: 'TAK_LOGIN_PASSWORD_CHANGE_URL',                Value: cf.ref('LoginPasswordChangeURL') },
                        { Name: 'TAK_OIDC_REDIRECT_URI',                        Value: cf.join(['https://', cf.ref('TAKServerSubdomain'), '.', cf.importValue(cf.join(['tak-vpc-', cf.ref('Environment'), '-hosted-zone-name'])), '/login/redirect']) },
                        { Name: 'CLOUDTAK_OIDC_REDIRECT_URI',                   Value: cf.join(['https://', cf.ref('CloudTAKSubdomain'), '.', cf.importValue(cf.join(['tak-vpc-', cf.ref('Environment'), '-hosted-zone-name'])), '/api/login/oidc/callback']) },
                        { Name: 'COTAK_OIDC_URL',                               Value: cf.ref('COTAKWebsiteURL') },
                        { Name: 'COTAK_BRAND_DOMAIN',                           Value: cf.join(['auth.', cf.importValue(cf.join(['tak-vpc-', cf.ref('Environment'), '-hosted-zone-name']))]) },
                        { Name: 'AUTHENTIK_STORAGE__BACKEND',                  Value: 's3' },
                        { Name: 'AUTHENTIK_STORAGE__S3__REGION',               Value: cf.region },
                        { Name: 'AUTHENTIK_STORAGE__S3__BUCKET_NAME',          Value: cf.ref('MediaBucket') }
                    ],
                    Secrets: [
                        { Name: 'AUTHENTIK_POSTGRESQL__PASSWORD',   ValueFrom: cf.join([cf.ref('DBMasterSecret'), ':password::']) },
                        { Name: 'AUTHENTIK_SECRET_KEY',             ValueFrom: cf.ref('AuthentikSecretKey') },
                        { Name: 'AUTHENTIK_BOOTSTRAP_PASSWORD',     ValueFrom: cf.join([cf.ref('AuthentikAdminUserPassword'), ':password::']) },
                        { Name: 'AUTHENTIK_BOOTSTRAP_TOKEN',        ValueFrom: cf.ref('AuthentikAdminUserToken') },
                        { Name: 'TAK_OIDC_CLIENT_ID',               ValueFrom: cf.join([cf.ref('TAKOIDCSecret'), ':clientId::']) },
                        { Name: 'TAK_OIDC_CLIENT_SECRET',           ValueFrom: cf.join([cf.ref('TAKOIDCSecret'), ':clientSecret::']) },
                        { Name: 'CLOUDTAK_OIDC_CLIENT_ID',          ValueFrom: cf.join([cf.ref('CloudTAKOIDCSecret'), ':clientId::']) },
                        { Name: 'CLOUDTAK_OIDC_CLIENT_SECRET',      ValueFrom: cf.join([cf.ref('CloudTAKOIDCSecret'), ':clientSecret::']) },
                        { Name: 'COTAK_OIDC_CLIENT_ID',             ValueFrom: cf.join([cf.ref('COTAKOIDCSecret'), ':clientId::']) },
                        { Name: 'COTAK_OIDC_CLIENT_SECRET',         ValueFrom: cf.join([cf.ref('COTAKOIDCSecret'), ':clientSecret::']) }
                    ],
                    EnvironmentFiles: [
                        cf.if('S3ConfigValueSet',
                            {
                                Value: cf.join([cf.join([cf.importValue(cf.join(['tak-authentik-config-s3-', cf.ref('Environment'), '-s3'])), '/authentik-config.env'])]),
                                Type: 's3'
                            },
                            cf.ref('AWS::NoValue')
                        )],
                    LogConfiguration: {
                        LogDriver: 'awslogs',
                        Options: {
                            'awslogs-group': cf.stackName,
                            'awslogs-region': cf.region,
                            'awslogs-stream-prefix': cf.stackName,
                            'awslogs-create-group': true
                        }
                    },
                    RestartPolicy: {
                        Enabled: true
                    },
                    Essential: true
                }]
            }
        },
        ServerService: {
            Type: 'AWS::ECS::Service',
            Properties: {
                ServiceName: cf.join('-', [cf.stackName, 'Server']),
                Cluster: cf.join(['tak-vpc-', cf.ref('Environment')]),
                DeploymentConfiguration: {
                    Alarms: {
                        AlarmNames: [],
                        Enable: false,
                        Rollback: false
                    },
                    MaximumPercent: 200,
                    MinimumHealthyPercent: 100
                },
                EnableExecuteCommand: cf.ref('EnableExecute'),
                TaskDefinition: cf.ref('ServerTaskDefinition'),
                LaunchType: 'FARGATE',
                HealthCheckGracePeriodSeconds: 300,
                NetworkConfiguration: {
                    AwsvpcConfiguration: {
                        AssignPublicIp: 'DISABLED',
                        SecurityGroups: [cf.ref('ServiceSecurityGroup')],
                        Subnets:  [
                            cf.importValue(cf.join(['tak-vpc-', cf.ref('Environment'), '-subnet-private-a'])),
                            cf.importValue(cf.join(['tak-vpc-', cf.ref('Environment'), '-subnet-private-b']))
                        ]
                    }
                },
                LoadBalancers: [{
                    ContainerName: 'AuthentikServerContainer',
                    ContainerPort: 9000,
                    TargetGroupArn: cf.ref('TargetGroup')
                }]
            }
        },
        AutoScalingRole: {
            Type: 'AWS::IAM::Role',
            Properties: {
                AssumeRolePolicyDocument: {
                    Version: '2012-10-17',
                    Statement: [{
                        Effect: 'Allow',
                        Principal: {
                            Service: 'application-autoscaling.amazonaws.com'
                        },
                        Action: 'sts:AssumeRole'
                    }]
                },
                ManagedPolicyArns: [
                    cf.join(['arn:', cf.partition, ':iam::aws:policy/service-role/AmazonEC2ContainerServiceAutoscaleRole'])
                ],
                Path: '/service-role/'
            }
        },
        ServerServiceScalableTarget: {
            Type: 'AWS::ApplicationAutoScaling::ScalableTarget',
            DependsOn: 'ServerService',
            Properties: {
                MaxCapacity: cf.ref('ServerAutoScalingMaxCapacity'),
                MinCapacity: cf.if('CreateProdResources', 2, 1),
                ResourceId: cf.join([
                    'service/',
                    cf.join(['tak-vpc-', cf.ref('Environment')]),
                    '/',
                    cf.join('-', [cf.stackName, 'Server'])
                ]),
                RoleARN: cf.getAtt('AutoScalingRole', 'Arn'),
                ScalableDimension: 'ecs:service:DesiredCount',
                ServiceNamespace: 'ecs'
            }
        },
        ServerServiceCPUScalingPolicy: {
            Type: 'AWS::ApplicationAutoScaling::ScalingPolicy',
            Properties: {
                PolicyName: cf.join('-', [cf.stackName, 'server-cpu-scaling']),
                PolicyType: 'TargetTrackingScaling',
                ScalingTargetId: cf.ref('ServerServiceScalableTarget'),
                TargetTrackingScalingPolicyConfiguration: {
                    PredefinedMetricSpecification: {
                        PredefinedMetricType: 'ECSServiceAverageCPUUtilization'
                    },
                    ScaleInCooldown: 120,
                    ScaleOutCooldown: 60,
                    TargetValue: 60
                }
            }
        },
        ServerServiceMemoryScalingPolicy: {
            Type: 'AWS::ApplicationAutoScaling::ScalingPolicy',
            Properties: {
                PolicyName: cf.join('-', [cf.stackName, 'server-memory-scaling']),
                PolicyType: 'TargetTrackingScaling',
                ScalingTargetId: cf.ref('ServerServiceScalableTarget'),
                TargetTrackingScalingPolicyConfiguration: {
                    PredefinedMetricSpecification: {
                        PredefinedMetricType: 'ECSServiceAverageMemoryUtilization'
                    },
                    ScaleInCooldown: 120,
                    ScaleOutCooldown: 60,
                    TargetValue: 75
                }
            }
        },
        WorkerService: {
            Type: 'AWS::ECS::Service',
            Properties: {
                ServiceName: cf.join('-', [cf.stackName, 'Worker']),
                Cluster: cf.join(['tak-vpc-', cf.ref('Environment')]),
                DeploymentConfiguration: {
                    Alarms: {
                        AlarmNames: [],
                        Enable: false,
                        Rollback: false
                    },
                    MaximumPercent: 200,
                    MinimumHealthyPercent: 50
                },
                EnableExecuteCommand: cf.ref('EnableExecute'),
                TaskDefinition: cf.ref('WorkerTaskDefinition'),
                LaunchType: 'FARGATE',
                HealthCheckGracePeriodSeconds: 300,
                DesiredCount: cf.if('CreateProdResources', 2, 1),
                NetworkConfiguration: {
                    AwsvpcConfiguration: {
                        AssignPublicIp: 'DISABLED',
                        SecurityGroups: [cf.ref('ServiceSecurityGroup')],
                        Subnets:  [
                            cf.importValue(cf.join(['tak-vpc-', cf.ref('Environment'), '-subnet-private-a'])),
                            cf.importValue(cf.join(['tak-vpc-', cf.ref('Environment'), '-subnet-private-b']))
                        ]
                    }
                }
            }
        },
        ServiceSecurityGroup: {
            Type: 'AWS::EC2::SecurityGroup',
            Properties: {
                Tags: [{
                    Key: 'Name',
                    Value: cf.join('-', [cf.stackName, 'ecs-service-sg'])
                }],
                GroupName: cf.join('-', [cf.stackName, 'ecs-service-sg']),
                GroupDescription: cf.join('-', [cf.stackName, 'ecs-sg']),
                VpcId: cf.importValue(cf.join(['tak-vpc-', cf.ref('Environment'), '-vpc'])),
                SecurityGroupIngress: [{
                    Description: 'ALB Traffic',
                    SourceSecurityGroupId: cf.ref('ALBSecurityGroup'),
                    IpProtocol: 'tcp',
                    FromPort: 9000,
                    ToPort: 9000
                }]
            }
        }
    },
    Conditions: {
        CreateProdResources: cf.equals(cf.ref('EnvType'), 'prod'),
        S3ConfigValueSet: cf.equals(cf.ref('AuthentikConfigFile'), 'true')
    },
    Outputs: {
        API: {
            Description: 'HTTP(S) ALB endpoint for CNAME',
            Export: {
                Name: cf.join([cf.stackName, '-api-endpoint'])
            },
            Value: cf.getAtt('ALB', 'DNSName')
        },
        LDAPServiceUsername: {
            Description: 'LDAP Service Username',
            Export: {
                Name: cf.join([cf.stackName, '-ldap-svc-username'])
            },
            Value: cf.sub('{{resolve:secretsmanager:${AWS::StackName}/svc:SecretString:username:AWSCURRENT}}')
        }
    }
};

