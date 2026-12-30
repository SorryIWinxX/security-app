import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type FindOptionsWhere, Like, Repository } from 'typeorm';
import { Opening } from '../openings/opening.entity';
import { type CityCount, type FindJobsDto, type Job, type JobPage, toJob } from './jobs.dto';

const PAGE_SIZE = 10;

/** What anyone can see: a suspended company disappears from the board with its openings. */
export const PUBLISHED = { status: 'open', company: { active: true } } as const;

@Injectable()
export class JobsService {
  constructor(@InjectRepository(Opening) private readonly openings: Repository<Opening>) {}

  /** Open openings that match every filter, newest first. */
  async search({ search, city, workMode, contract, page = 1 }: FindJobsDto): Promise<JobPage> {
    const filters: FindOptionsWhere<Opening> = {
      ...PUBLISHED,
      ...(city ? { city: contains(city) } : {}),
      ...(workMode ? { workMode } : {}),
      ...(contract ? { contract } : {}),
    };
    const text = search ? contains(search) : undefined;
    const [openings, total] = await this.openings.findAndCount({
      where:
        text === undefined
          ? filters
          : [
              { ...filters, title: text },
              { ...filters, description: text },
              { ...filters, company: { active: true, name: text } },
            ],
      relations: { company: true },
      order: { publishedAt: 'DESC', id: 'ASC' },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    });
    return { items: openings.map(toJob), total, pageSize: PAGE_SIZE };
  }

  async find(id: string): Promise<Job> {
    const opening = await this.openings.findOne({
      where: { id, ...PUBLISHED },
      relations: { company: true },
    });
    // The same answer for a closed one, so nobody learns that it exists.
    if (opening === null) throw new NotFoundException('Esta vacante ya no está disponible.');
    return toJob(opening);
  }

  /** Cities with open openings, those with more first. */
  async cities(): Promise<CityCount[]> {
    const rows = await this.openings
      .createQueryBuilder('opening')
      .select('opening.city', 'city')
      .addSelect('COUNT(*)', 'jobs')
      .innerJoin('opening.company', 'company')
      .where("opening.status = 'open' AND company.active AND opening.city <> ''")
      .groupBy('opening.city')
      .orderBy('jobs', 'DESC')
      .addOrderBy('city', 'ASC')
      .limit(12)
      .getRawMany<{ city: string; jobs: string }>();
    return rows.map(({ city, jobs }) => ({ city, jobs: Number(jobs) }));
  }
}

export function contains(text: string) {
  return Like(`%${text.replace(/[\\%_]/g, '\\$&')}%`);
}
