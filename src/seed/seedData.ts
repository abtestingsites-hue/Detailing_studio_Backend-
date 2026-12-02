import { PrismaClient } from '@prisma/client';
import path from 'path';

// Delegate to certified PostgreSQL multi-tenant migration & seed loader
require('../scripts/loadPostgresFromSnapshot');
