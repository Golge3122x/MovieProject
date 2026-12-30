using Autofac;
using Core.IRepository;
using Core.IService;
using Repository;
using Service;

namespace MovieAPI.Modules
{
    public class RepoServiceModule: Module
    {
        protected override void Load(ContainerBuilder builder)
        {
            //Repository
            builder.RegisterType<UserRepository>().As<IUserRepository>();
            builder.RegisterType<CategoryRepository>().As<ICategoryRepository>();
            builder.RegisterType<MovieRepository>().As<IMovieRepository>();
            builder.RegisterType<SeriesRepository>().As<ISeriesRepository>();
            builder.RegisterType<CommentRepository>().As<ICommentRepository>();
            builder.RegisterType<MovieCategoryRepository>().As<IMovieCategoryRepository>();
            builder.RegisterType<ActorRepository>().As<IActorRepository>();
            builder.RegisterType<MovieActorsRepository>().As<IMovieActorsRepository>();
            builder.RegisterType<MovieReactionsRepository>().As<IMovieReactionsRepository>();
            builder.RegisterType<DirectorRepository>().As<IDirectorRepository>();
            builder.RegisterType<MovieDirectorRepository>().As<IMovieDirectorRepository>();

            //Service
            builder.RegisterType<UserService>().As<IUserService>();
            builder.RegisterType<CategoryService>().As<ICategoryService>();
            builder.RegisterType<MovieService>().As<IMovieService>();
            builder.RegisterType<SeriesService>().As<ISeriesService>();
            builder.RegisterType<CommentService>().As<ICommentService>();
            builder.RegisterType<MovieCategoryService>().As<IMovieCategoryService>();
            builder.RegisterType<ActorService>().As<IActorService>();
            builder.RegisterType<MovieActorsService>().As<IMovieActorsService>();
            builder.RegisterType<MovieReactionsService>().As<IMovieReactionsService>();
            builder.RegisterType<DirectorService>().As<IDirectorService>();
            builder.RegisterType<MovieDirectorService>().As<IMovieDirectorService>();
        }
    }
}
